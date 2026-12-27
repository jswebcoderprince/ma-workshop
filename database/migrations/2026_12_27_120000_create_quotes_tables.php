<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Quotations (client request 2026-12-27): a price proposal with labour and parts lines, printed as a PDF, with its
 * own numbers so no invoice number is used. When the customer accepts, its lines go into a job, and the job's
 * invoice is issued as before. Only new tables: nothing existing is changed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotes', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('number')->unique();
            $table->foreignId('customer_id')->constrained()->restrictOnDelete();
            $table->foreignId('vehicle_id')->nullable()->constrained()->nullOnDelete();
            $table->text('title');
            $table->text('notes')->nullable();
            $table->date('issued_on');
            $table->date('valid_until');
            $table->string('status', 20)->default('open')->index();
            $table->foreignId('work_order_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('accepted_at')->nullable();
            $table->timestamps();
        });

        Schema::create('quote_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quote_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10);
            $table->string('description');
            $table->decimal('quantity', 10, 2);
            $table->string('unit', 10);
            $table->integer('unit_price_cents');
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_lines');
        Schema::dropIfExists('quotes');
    }
};
