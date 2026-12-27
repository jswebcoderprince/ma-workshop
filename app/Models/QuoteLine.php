<?php

namespace App\Models;

use App\Enums\LineKind;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuoteLine extends Model
{
    protected $fillable = ['quote_id', 'kind', 'description', 'quantity', 'unit', 'unit_price_cents', 'sort_order'];

    protected function casts(): array
    {
        return ['kind' => LineKind::class, 'quantity' => 'decimal:2', 'unit_price_cents' => 'integer'];
    }

    public function quote(): BelongsTo
    {
        return $this->belongsTo(Quote::class);
    }
}
