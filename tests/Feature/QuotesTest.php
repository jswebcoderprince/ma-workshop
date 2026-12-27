<?php

namespace Tests\Feature;

use App\Enums\QuoteStatus;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Mechanic;
use App\Models\Quote;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\WorkOrder;
use App\Support\Settings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Date;
use Tests\TestCase;

/** Quotations (client request 2026-12-27): own numbers, PDF, accepted into a job without typing anything again. */
class QuotesTest extends TestCase
{
    use RefreshDatabase;

    private Mechanic $tomas;

    private Customer $jonas;

    private Vehicle $audi;

    protected function setUp(): void
    {
        parent::setUp();
        Date::setTestNow(Date::parse('2026-11-23 11:20:00', 'UTC'));
        $this->actingAs(User::factory()->create());
        Settings::setMany(['vat_payer' => true, 'vat_rate' => 21, 'invoice_series' => 'MAE', 'invoice_next_number' => 7, 'payment_days' => 14]);
        Settings::set('company', ['name' => 'MA Engine Lab', 'code' => '123', 'vat_code' => 'LT1', 'address' => 'Prienai', 'bank' => '', 'phone' => '', 'email' => '']);
        $this->tomas = Mechanic::create(['name' => 'Tomas', 'vehicle_types' => ['car'], 'work_days' => [1, 2, 3, 4, 5, 6]]);
        $this->jonas = Customer::create(['name' => 'Jonas Petraitis', 'phone' => '+370 600 11111']);
        $this->audi = Vehicle::create(['customer_id' => $this->jonas->id, 'type' => 'car', 'make_model' => 'Audi A4', 'plate' => 'ABC123']);
    }

    private function quoteWithLines(): Quote
    {
        $this->post('/quotes', ['customer_id' => $this->jonas->id, 'vehicle_id' => $this->audi->id, 'title' => 'Paskirstymo diržo keitimas'])->assertSessionHasNoErrors();
        $quote = Quote::sole();
        $this->post("/quotes/{$quote->id}/lines", ['kind' => 'labour', 'description' => 'Diržo keitimas', 'quantity' => '3', 'unit' => 'h', 'unit_price' => '40'])->assertSessionHasNoErrors();
        $this->post("/quotes/{$quote->id}/lines", ['kind' => 'part', 'description' => 'Diržo komplektas', 'quantity' => '1', 'unit' => 'set', 'unit_price' => '185,50'])->assertSessionHasNoErrors();

        return $quote->fresh();
    }

    public function test_a_quote_has_its_own_numbers_and_never_uses_an_invoice_number(): void
    {
        $quote = $this->quoteWithLines();

        $this->assertSame('PAS-0001', $quote->displayNumber());
        $this->assertSame(['2026-11-23', '2026-12-07'], [$quote->issued_on->format('Y-m-d'), $quote->valid_until->format('Y-m-d')]);
        $this->assertSame(QuoteStatus::Open, $quote->status);
        $this->assertSame(0, Invoice::count());
        $this->assertSame(7, (int) Settings::get('invoice_next_number'));

        // 3 h × 40 + 185.50 = 305.50 without VAT, 21 % VAT on top.
        $this->get("/quotes/{$quote->id}")->assertOk()->assertInertia(fn ($page) => $page
            ->component('quotes/show')
            ->where('quote.number', 'PAS-0001')
            ->where('totals.subtotal', 30550)
            ->where('totals.vat', 6416)
            ->where('totals.total', 36966)
            ->has('lines', 2));
        $this->get("/quotes/{$quote->id}/print")->assertOk()->assertInertia(fn ($page) => $page
            ->component('print/quote')
            ->where('quote.total', 36966)
            ->where('quote.vehicle', 'Audi A4 ABC 123')
            ->where('quote.buyer.name', 'Jonas Petraitis'));

        $this->post('/quotes', ['customer_id' => $this->jonas->id, 'title' => 'Kitas'])->assertSessionHasNoErrors();
        $this->assertSame('PAS-0002', Quote::latest('id')->first()->displayNumber());
    }

    public function test_a_quote_for_a_new_customer_and_vehicle(): void
    {
        $this->post('/quotes', [
            'customer' => ['name' => 'Ona Kazlauskienė', 'phone' => '+370 611 22222'],
            'vehicle' => ['type' => 'car', 'make_model' => 'Toyota Corolla', 'plate' => 'zzz 999'],
            'title' => 'Stabdžių remontas',
        ])->assertSessionHasNoErrors();

        $quote = Quote::sole();
        $this->assertSame('Ona Kazlauskienė', $quote->customer->name);
        $this->assertSame('ZZZ999', $quote->vehicle->plate);
        $this->get('/quotes')->assertOk()->assertInertia(fn ($page) => $page->component('quotes/index')->has('quotes.data', 1)->where('counts.open', 1));
    }

    public function test_accepting_books_a_job_that_brings_the_lines_and_the_job_invoice_needs_no_typing(): void
    {
        $quote = $this->quoteWithLines();
        $this->get("/quotes/{$quote->id}/book")->assertRedirect(route('calendar', ['new' => 1, 'quote' => $quote->id]));
        $this->get(route('calendar', ['new' => 1, 'quote' => $quote->id]))->assertInertia(fn ($page) => $page
            ->where('fromQuote.id', $quote->id)->where('fromQuote.customerId', $this->jonas->id)
            ->where('fromQuote.vehicleId', $this->audi->id)->where('fromQuote.title', 'Paskirstymo diržo keitimas')->where('fromQuote.lines', 2));

        $this->post('/jobs', [
            'customer_id' => $this->jonas->id, 'vehicle_id' => $this->audi->id, 'mechanic_id' => $this->tomas->id,
            'description' => 'Paskirstymo diržo keitimas', 'date' => '2026-11-24', 'quarter' => 0, 'duration' => 4, 'quote_id' => $quote->id,
        ])->assertSessionHasNoErrors();

        $job = WorkOrder::sole();
        $this->assertSame(['Diržo keitimas', 'Diržo komplektas'], $job->lines()->pluck('description')->all());
        $this->assertSame([12000, 18550], $job->lines->map(fn ($l) => $l->totalCents())->all());
        $quote->refresh();
        $this->assertSame(QuoteStatus::Accepted, $quote->status);
        $this->assertSame($job->id, $quote->work_order_id);

        // Locked: no more changes, cannot be accepted twice or deleted.
        $this->post("/quotes/{$quote->id}/lines", ['kind' => 'part', 'description' => 'x', 'quantity' => 1, 'unit' => 'pcs', 'unit_price' => 1])->assertSessionHasErrors('lines');
        $this->post('/jobs', ['customer_id' => $this->jonas->id, 'vehicle_id' => $this->audi->id, 'mechanic_id' => $this->tomas->id, 'description' => 'x', 'date' => '2026-11-25', 'quarter' => 0, 'duration' => 1, 'quote_id' => $quote->id])
            ->assertSessionHasErrors('quote_id');
        $this->delete("/quotes/{$quote->id}")->assertSessionHasErrors('quote');

        // The invoice is issued from the job as before, with the same total and the next invoice number.
        $this->post("/jobs/{$job->id}/invoice", ['issued_on' => '2026-11-24', 'due_on' => '2026-12-08'])->assertSessionHasNoErrors();
        $invoice = Invoice::sole();
        $this->assertSame(['MAE-0007', 36966], [$invoice->displayNumber(), $invoice->total_cents]);
    }

    public function test_accepting_into_a_job_already_booked_adds_the_lines(): void
    {
        $quote = $this->quoteWithLines();
        $job = WorkOrder::create(['customer_id' => $this->jonas->id, 'vehicle_id' => $this->audi->id, 'mechanic_id' => $this->tomas->id, 'description' => 'Apžiūra', 'start_date' => '2026-11-25', 'start_quarter' => 0, 'duration_quarters' => 2]);
        $job->lines()->create(['kind' => 'labour', 'description' => 'Apžiūra', 'quantity' => 1, 'unit' => 'h', 'unit_price_cents' => 4000, 'sort_order' => 1]);
        $this->get("/quotes/{$quote->id}")->assertInertia(fn ($page) => $page->where('jobs.0.id', $job->id));

        $this->post("/quotes/{$quote->id}/attach/{$job->id}")->assertRedirect(route('jobs.show', $job));

        $this->assertSame(['Apžiūra', 'Diržo keitimas', 'Diržo komplektas'], $job->lines()->pluck('description')->all());
        $this->assertSame(QuoteStatus::Accepted, $quote->fresh()->status);
    }

    public function test_a_job_with_an_invoice_or_of_another_customer_cannot_take_a_quote(): void
    {
        $quote = $this->quoteWithLines();
        $other = Customer::create(['name' => 'Kitas']);
        $foreign = WorkOrder::create(['customer_id' => $other->id, 'mechanic_id' => $this->tomas->id, 'description' => 'x', 'start_date' => '2026-11-25', 'start_quarter' => 0, 'duration_quarters' => 1]);
        $this->post("/quotes/{$quote->id}/attach/{$foreign->id}")->assertSessionHasErrors('quote');

        $invoiced = WorkOrder::create(['customer_id' => $this->jonas->id, 'mechanic_id' => $this->tomas->id, 'description' => 'y', 'start_date' => '2026-11-26', 'start_quarter' => 0, 'duration_quarters' => 1]);
        $invoiced->lines()->create(['kind' => 'labour', 'description' => 'y', 'quantity' => 1, 'unit' => 'h', 'unit_price_cents' => 1000]);
        $this->post("/jobs/{$invoiced->id}/invoice", ['issued_on' => '2026-11-26', 'due_on' => '2026-12-10'])->assertSessionHasNoErrors();
        $this->post("/quotes/{$quote->id}/attach/{$invoiced->id}")->assertSessionHasErrors('quote');

        $this->assertSame(QuoteStatus::Open, $quote->fresh()->status);
        $this->assertSame(1, $invoiced->lines()->count());
    }

    public function test_declined_quotes_can_be_opened_again_and_deleted_and_customers_with_quotes_stay(): void
    {
        $quote = $this->quoteWithLines();
        $this->post("/quotes/{$quote->id}/status", ['status' => 'declined'])->assertSessionHasNoErrors();
        $this->assertSame(QuoteStatus::Declined, $quote->fresh()->status);
        $this->patch("/quotes/{$quote->id}", ['title' => 'x', 'valid_until' => '2026-12-31'])->assertSessionHasErrors('quote');
        $this->post("/quotes/{$quote->id}/status", ['status' => 'open']);
        $this->patch("/quotes/{$quote->id}", ['title' => 'Diržas ir pompa', 'notes' => 'Detalės per 2 d.', 'valid_until' => '2026-12-31', 'vehicle_id' => null])->assertSessionHasNoErrors();
        $this->assertSame(['Diržas ir pompa', '2026-12-31', null], [$quote->fresh()->title, $quote->fresh()->valid_until->format('Y-m-d'), $quote->fresh()->vehicle_id]);

        $this->delete("/customers/{$this->jonas->id}")->assertSessionHasErrors('customer');
        $this->delete("/quotes/{$quote->id}")->assertRedirect(route('quotes'));
        $this->assertSame(0, Quote::count());
    }
}
