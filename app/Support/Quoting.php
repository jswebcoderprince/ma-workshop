<?php

namespace App\Support;

use App\Enums\QuoteStatus;
use App\Models\ActivityLog;
use App\Models\Quote;
use App\Models\QuoteLine;
use App\Models\WorkOrder;
use App\Models\WorkOrderLine;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/** Quote numbers and turning an accepted quote into a job's lines (docs/SCOPE.md, quotations). */
final class Quoting
{
    public static function nextNumber(): int
    {
        return (int) Quote::query()->max('number') + 1;
    }

    /**
     * The customer accepted: copy the quote's lines into the job (after any lines it already has), lock the quote and
     * link it to the job. The job's invoice is then issued as usual, so no detail is typed twice.
     */
    public static function accept(Quote $quote, WorkOrder $job): void
    {
        DB::transaction(function () use ($quote, $job) {
            $quote = Quote::query()->whereKey($quote->id)->lockForUpdate()->firstOrFail();
            if (! $quote->isOpen()) {
                throw new RuntimeException('quote not open');
            }
            if ($job->invoices()->whereNull('voided_at')->exists()) {
                throw new RuntimeException('job invoiced');
            }
            $order = (int) $job->lines()->max('sort_order');
            foreach ($quote->lines as $line) {
                $job->lines()->create([
                    'kind' => $line->kind,
                    'description' => $line->description,
                    'quantity' => $line->quantity,
                    'unit' => $line->unit,
                    'unit_price_cents' => $line->unit_price_cents,
                    'sort_order' => ++$order,
                ]);
            }
            $quote->update(['status' => QuoteStatus::Accepted, 'work_order_id' => $job->id, 'accepted_at' => now()]);
        });
        ActivityLog::record('quote.accepted', $quote, ['job' => $job->id, 'number' => $job->displayNumber()]);
        ActivityLog::record('job.from_quote', $job, ['quote' => $quote->displayNumber(), 'lines' => $quote->lines()->count()]);
    }

    /** @return array<string, mixed> */
    public static function line(Model $l): array
    {
        /** @var QuoteLine|WorkOrderLine $l */
        return [
            'id' => $l->id,
            'kind' => $l->kind->value,
            'description' => $l->description,
            'quantity' => (float) $l->quantity,
            'unit' => $l->unit,
            'unitPrice' => $l->unit_price_cents,
            'total' => Invoicing::lineTotal($l->quantity, $l->unit_price_cents),
        ];
    }
}
