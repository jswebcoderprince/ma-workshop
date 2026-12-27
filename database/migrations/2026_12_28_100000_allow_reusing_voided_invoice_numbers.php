<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Client request 2026-12-27: the number of a voided invoice can be used again. The voided invoice keeps its number as
 * history, so (series, number) is no longer unique by itself. `valid_number` is the number while the invoice is valid
 * and empty once voided; its unique index makes two valid invoices with the same number impossible.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->unsignedInteger('valid_number')->nullable()->virtualAs('CASE WHEN voided_at IS NULL THEN number END');
        });
        // The new rule is in place before the old one goes.
        Schema::table('invoices', function (Blueprint $table) {
            $table->unique(['series', 'valid_number']);
            $table->index(['series', 'number']);
            $table->dropUnique(['series', 'number']);
        });
    }

    /** Only possible while no voided number has been used again. */
    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->unique(['series', 'number']);
            $table->dropIndex(['series', 'number']);
            $table->dropUnique(['series', 'valid_number']);
        });
        Schema::table('invoices', fn (Blueprint $table) => $table->dropColumn('valid_number'));
    }
};
