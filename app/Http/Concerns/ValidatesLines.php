<?php

namespace App\Http\Concerns;

use App\Support\Invoicing;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** One labour or parts line, as typed in a job or a quote. Prices in euros, stored in cents. */
trait ValidatesLines
{
    /** @return array{kind: string, description: string, quantity: float, unit: string, unit_price_cents: int} */
    protected function validatedLine(Request $request): array
    {
        // Prices are typed in euros; "12,50" works as well as "12.50".
        $request->merge(['unit_price' => str_replace([',', ' '], ['.', ''], (string) $request->input('unit_price'))]);
        $request->merge(['quantity' => str_replace(',', '.', (string) $request->input('quantity'))]);
        $v = $request->validate([
            'kind' => ['required', Rule::in(['labour', 'part'])],
            'description' => ['required', 'string', 'max:255'],
            'quantity' => ['required', 'numeric', 'min:0.01', 'max:99999'],
            'unit' => ['required', Rule::in(Invoicing::UNITS)],
            'unit_price' => ['required', 'numeric', 'min:0', 'max:999999'],
        ]);

        return [
            'kind' => $v['kind'],
            'description' => $v['description'],
            'quantity' => round((float) $v['quantity'], 2),
            'unit' => $v['unit'],
            'unit_price_cents' => (int) round((float) $v['unit_price'] * 100),
        ];
    }
}
