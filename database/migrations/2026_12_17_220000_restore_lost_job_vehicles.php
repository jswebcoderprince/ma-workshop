<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Editing a job in the calendar panel used to take the vehicle off it (fixed 2026-12-17), so the job card and invoice
 * printed without one. Put it back where there is no doubt: the customer has exactly one vehicle.
 */
return new class extends Migration
{
    public function up(): void
    {
        $jobs = DB::table('work_orders')->whereNull('vehicle_id')->get(['id', 'customer_id']);
        foreach ($jobs as $job) {
            $vehicles = DB::table('vehicles')->where('customer_id', $job->customer_id)->pluck('id');
            if ($vehicles->count() === 1) {
                DB::table('work_orders')->where('id', $job->id)->update(['vehicle_id' => $vehicles[0]]);
            }
        }
    }

    public function down(): void
    {
        // Nothing to undo: the links were correct before they were lost.
    }
};
