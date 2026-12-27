<?php

namespace App\Models;

use App\Enums\QuoteStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A price proposal for a customer. Its own numbers (PAS-0001), never an invoice number. */
class Quote extends Model
{
    public const SERIES = 'PAS';

    protected $fillable = ['number', 'customer_id', 'vehicle_id', 'title', 'notes', 'issued_on', 'valid_until', 'status', 'work_order_id', 'accepted_at'];

    protected function casts(): array
    {
        return [
            'issued_on' => 'date:Y-m-d',
            'valid_until' => 'date:Y-m-d',
            'status' => QuoteStatus::class,
            'accepted_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function workOrder(): BelongsTo
    {
        return $this->belongsTo(WorkOrder::class);
    }

    public function lines(): HasMany
    {
        return $this->hasMany(QuoteLine::class)->orderBy('sort_order')->orderBy('id');
    }

    public function displayNumber(): string
    {
        return self::SERIES.'-'.str_pad((string) $this->number, 4, '0', STR_PAD_LEFT);
    }

    public function isOpen(): bool
    {
        return $this->status === QuoteStatus::Open;
    }
}
