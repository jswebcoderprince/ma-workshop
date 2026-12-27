<?php

namespace App\Http\Controllers;

use App\Enums\QuoteStatus;
use App\Http\Concerns\ValidatesLines;
use App\Models\ActivityLog;
use App\Models\Customer;
use App\Models\Quote;
use App\Models\QuoteLine;
use App\Models\Vehicle;
use App\Models\WorkOrder;
use App\Scheduling\WorkCalendar;
use App\Support\Invoicing;
use App\Support\Quoting;
use App\Support\Settings;
use App\Support\Workshop;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

/** Quotations: prepare, print as PDF, then accept into a new or existing job. Never uses an invoice number. */
class QuoteController extends Controller
{
    use ValidatesLines;

    private const VALID_DAYS = 14;

    public function index(Request $request, Workshop $workshop): Response
    {
        $status = in_array($request->query('status'), ['open', 'accepted', 'declined', 'all'], true) ? $request->query('status') : 'open';
        $q = trim((string) $request->query('q', ''));
        $query = Quote::query()->with(['customer', 'vehicle', 'lines', 'workOrder']);
        if ($status !== 'all') {
            $query->where('status', $status);
        }
        if ($q !== '') {
            $query->where(fn (Builder $w) => $w
                ->where('title', 'like', '%'.$q.'%')
                ->orWhereHas('customer', fn (Builder $c) => $c->search($q))
                ->orWhere('number', ltrim(preg_replace('/\D+/', '', $q), '0') ?: -1));
        }
        $page = $query->orderByDesc('number')->paginate(25)->withQueryString();
        [$vatPayer, $vatRate] = self::vat();
        $counts = Quote::query()->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');

        return Inertia::render('quotes/index', [
            'filters' => ['status' => $status, 'q' => $q],
            'counts' => ['open' => (int) ($counts['open'] ?? 0), 'accepted' => (int) ($counts['accepted'] ?? 0), 'declined' => (int) ($counts['declined'] ?? 0), 'all' => (int) $counts->sum()],
            'today' => $workshop->today(),
            'quotes' => [
                'data' => collect($page->items())->map(fn (Quote $x) => [
                    'id' => $x->id,
                    'number' => $x->displayNumber(),
                    'title' => $x->title,
                    'status' => $x->status->value,
                    'issuedOn' => $x->issued_on->format('Y-m-d'),
                    'validUntil' => $x->valid_until->format('Y-m-d'),
                    'customer' => ['id' => $x->customer_id, 'name' => $x->customer?->name, 'phone' => $x->customer?->phone],
                    'vehicle' => $x->vehicle ? ['make' => $x->vehicle->make_model, 'plate' => Vehicle::formatPlate($x->vehicle->plate)] : null,
                    'total' => Invoicing::totals($x->lines, $vatPayer, $vatRate)['total'],
                    'job' => $x->workOrder ? ['id' => $x->workOrder->id, 'number' => $x->workOrder->displayNumber()] : null,
                ])->values(),
                'total' => $page->total(),
                'from' => $page->firstItem(),
                'to' => $page->lastItem(),
                'prev' => $page->previousPageUrl(),
                'next' => $page->nextPageUrl(),
            ],
        ]);
    }

    public function store(Request $request, Workshop $workshop): RedirectResponse
    {
        $v = $request->validate([
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'customer.name' => ['required_without:customer_id', 'nullable', 'string', 'max:120'],
            'customer.phone' => ['nullable', 'string', 'max:40', 'regex:/^[0-9+()\s-]+$/'],
            'vehicle_id' => ['nullable', 'integer', 'exists:vehicles,id'],
            'vehicle.type' => ['nullable', Rule::in(['car', 'moto', 'water'])],
            'vehicle.make_model' => ['nullable', 'string', 'max:80'],
            'vehicle.plate' => ['nullable', 'string', 'max:15'],
            'title' => ['required', 'string', 'max:2000'],
        ]);
        if (! empty($v['vehicle_id']) && Vehicle::whereKey($v['vehicle_id'])->value('customer_id') !== (int) ($v['customer_id'] ?? 0)) {
            return back()->withErrors(['vehicle_id' => __('This vehicle belongs to another customer.')]);
        }

        $quote = DB::transaction(function () use ($v, $workshop) {
            $customer = ! empty($v['customer_id'])
                ? Customer::findOrFail($v['customer_id'])
                : Customer::create(['name' => $v['customer']['name'], 'phone' => $v['customer']['phone'] ?? null]);
            $vehicleId = $v['vehicle_id'] ?? null;
            if (! $vehicleId && trim((string) ($v['vehicle']['make_model'] ?? '')) !== '') {
                $vehicleId = $customer->vehicles()->create([
                    'type' => $v['vehicle']['type'] ?? 'car',
                    'make_model' => $v['vehicle']['make_model'],
                    'plate' => $v['vehicle']['plate'] ?? null,
                ])->id;
            }
            $today = $workshop->today();

            return Quote::create([
                'number' => Quoting::nextNumber(),
                'customer_id' => $customer->id,
                'vehicle_id' => $vehicleId,
                'title' => $v['title'],
                'issued_on' => $today,
                'valid_until' => WorkCalendar::addDays($today, self::VALID_DAYS),
                'status' => QuoteStatus::Open,
            ]);
        });
        ActivityLog::record('quote.created', $quote, ['number' => $quote->displayNumber(), 'customer_id' => $quote->customer_id]);

        return redirect()->route('quotes.show', $quote)->with('status', 'saved');
    }

    public function show(Quote $quote, Workshop $workshop): Response
    {
        $quote->load(['customer.vehicles', 'vehicle', 'lines', 'workOrder']);
        [$vatPayer, $vatRate] = self::vat();
        // Jobs of this customer that can still take lines (no valid invoice), for "Add to an existing job".
        $jobs = $quote->isOpen()
            ? WorkOrder::query()->where('customer_id', $quote->customer_id)->where('status', '!=', 'completed')
                ->whereDoesntHave('invoices', fn (Builder $i) => $i->whereNull('voided_at'))
                ->with('vehicle')->orderBy('start_date')->limit(10)->get()
                ->map(fn (WorkOrder $w) => [
                    'id' => $w->id,
                    'number' => $w->displayNumber(),
                    'date' => $w->start_date->format('Y-m-d'),
                    'description' => $w->description,
                    'vehicle' => $w->vehicle?->make_model,
                ])->values()
            : [];

        return Inertia::render('quotes/show', [
            'quote' => [
                'id' => $quote->id,
                'number' => $quote->displayNumber(),
                'title' => $quote->title,
                'notes' => $quote->notes,
                'status' => $quote->status->value,
                'issuedOn' => $quote->issued_on->format('Y-m-d'),
                'validUntil' => $quote->valid_until->format('Y-m-d'),
                'customer' => $quote->customer->only(['id', 'name', 'phone', 'email', 'company_code', 'vat_code', 'address']),
                'vehicle' => $quote->vehicle ? CustomerController::vehicle($quote->vehicle) : null,
                'vehicles' => $quote->customer->vehicles->map(fn (Vehicle $x) => CustomerController::vehicle($x))->values(),
                'job' => $quote->workOrder ? ['id' => $quote->workOrder->id, 'number' => $quote->workOrder->displayNumber()] : null,
                'acceptedAt' => $quote->accepted_at?->setTimezone(config('workshop.timezone'))->format('Y-m-d'),
            ],
            'lines' => $quote->lines->map(fn (QuoteLine $l) => Quoting::line($l))->values(),
            'totals' => Invoicing::totals($quote->lines, $vatPayer, $vatRate),
            'jobs' => $jobs,
            'billing' => [
                'vatPayer' => $vatPayer,
                'vatRate' => $vatRate,
                'hourlyRate' => (int) Settings::get('hourly_rate_cents'),
                'units' => Invoicing::UNITS,
                'today' => $workshop->today(),
            ],
        ]);
    }

    /** Title, notes, valid until and which of the customer's vehicles. */
    public function update(Request $request, Quote $quote): RedirectResponse
    {
        if (! $quote->isOpen()) {
            return back()->withErrors(['quote' => __('Only an open quote can be changed.')]);
        }
        $v = $request->validate([
            'title' => ['required', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'valid_until' => ['required', 'date_format:Y-m-d'],
            'vehicle_id' => ['nullable', 'integer', Rule::exists('vehicles', 'id')->where('customer_id', $quote->customer_id)],
        ]);
        $quote->update($v);
        ActivityLog::record('quote.updated', $quote, $quote->getChanges());

        return back()->with('status', 'saved');
    }

    /** Declined, or open again. Accepted is set only by accepting into a job. */
    public function status(Request $request, Quote $quote): RedirectResponse
    {
        $v = $request->validate(['status' => ['required', Rule::in(['open', 'declined'])]]);
        if ($quote->status === QuoteStatus::Accepted) {
            return back()->withErrors(['quote' => __('This quote is already in a job.')]);
        }
        $quote->update(['status' => $v['status']]);
        ActivityLog::record('quote.status', $quote, ['status' => $v['status']]);

        return back()->with('status', 'saved');
    }

    public function destroy(Quote $quote): RedirectResponse
    {
        if ($quote->status === QuoteStatus::Accepted) {
            return back()->withErrors(['quote' => __('This quote is already in a job and cannot be deleted.')]);
        }
        ActivityLog::record('quote.deleted', null, ['number' => $quote->displayNumber(), 'customer_id' => $quote->customer_id, 'title' => $quote->title]);
        $quote->delete();

        return redirect()->route('quotes')->with('status', 'saved');
    }

    public function storeLine(Request $request, Quote $quote): RedirectResponse
    {
        if ($locked = $this->locked($quote)) {
            return $locked;
        }
        $quote->lines()->create($this->validatedLine($request) + ['sort_order' => (int) $quote->lines()->max('sort_order') + 1]);

        return back()->with('status', 'saved');
    }

    public function updateLine(Request $request, QuoteLine $quoteLine): RedirectResponse
    {
        if ($locked = $this->locked($quoteLine->quote)) {
            return $locked;
        }
        $quoteLine->update($this->validatedLine($request));

        return back()->with('status', 'saved');
    }

    public function destroyLine(QuoteLine $quoteLine): RedirectResponse
    {
        if ($locked = $this->locked($quoteLine->quote)) {
            return $locked;
        }
        $quoteLine->delete();

        return back()->with('status', 'saved');
    }

    /** A4 quotation for printing or "Save as PDF". */
    public function print(Quote $quote): Response
    {
        $quote->load(['customer', 'vehicle', 'lines']);
        [$vatPayer, $vatRate] = self::vat();
        $c = $quote->customer;

        return Inertia::render('print/quote', [
            'quote' => [
                'id' => $quote->id,
                'number' => $quote->displayNumber(),
                'title' => $quote->title,
                'notes' => $quote->notes,
                'issuedOn' => $quote->issued_on->format('Y-m-d'),
                'validUntil' => $quote->valid_until->format('Y-m-d'),
                'seller' => Settings::get('company'),
                'buyer' => ['name' => $c->name, 'company_code' => $c->company_code, 'vat_code' => $c->vat_code, 'address' => $c->address, 'phone' => $c->phone, 'email' => $c->email],
                'vehicle' => $quote->vehicle ? trim($quote->vehicle->make_model.' '.(Vehicle::formatPlate($quote->vehicle->plate) ?? '')) : null,
                'vatPayer' => $vatPayer,
                'vatRate' => $vatRate,
                'lines' => $quote->lines->map(fn (QuoteLine $l) => Quoting::line($l))->values(),
            ] + Invoicing::totals($quote->lines, $vatPayer, $vatRate),
        ]);
    }

    /** "Book a job": the job form opens with this quote's customer, vehicle and work; saving it brings the lines. */
    public function book(Quote $quote): RedirectResponse
    {
        if ($locked = $this->locked($quote)) {
            return $locked;
        }

        return redirect()->route('calendar', ['new' => 1, 'quote' => $quote->id]);
    }

    /** Accept into a job that is already booked: the lines are added to it. */
    public function attach(Quote $quote, WorkOrder $workOrder): RedirectResponse
    {
        if ($workOrder->customer_id !== $quote->customer_id) {
            return back()->withErrors(['quote' => __('That job belongs to another customer.')]);
        }
        try {
            Quoting::accept($quote, $workOrder);
        } catch (RuntimeException) {
            return back()->withErrors(['quote' => __('The quote could not be added: it is not open, or the job already has an invoice.')]);
        }

        return redirect()->route('jobs.show', $workOrder)->with('status', 'saved');
    }

    private function locked(Quote $quote): ?RedirectResponse
    {
        return $quote->isOpen() ? null : back()->withErrors(['lines' => __('Only an open quote can be changed.')]);
    }

    /** @return array{0: bool, 1: float} */
    private static function vat(): array
    {
        $vatPayer = (bool) Settings::get('vat_payer');

        return [$vatPayer, $vatPayer ? (float) Settings::get('vat_rate') : 0.0];
    }
}
