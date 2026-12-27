<?php

use App\Http\Controllers\CalendarController;
use App\Http\Controllers\ClosureController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\JobController;
use App\Http\Controllers\MechanicController;
use App\Http\Controllers\OverviewController;
use App\Http\Controllers\QuoteController;
use App\Http\Controllers\TimeOffController;
use App\Http\Controllers\VehicleController;
use App\Http\Controllers\WorkOrderController;
use App\Http\Controllers\WorkOrderLineController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth')->group(function () {
    Route::get('/', OverviewController::class)->name('overview');

    Route::get('mechanics', [MechanicController::class, 'index'])->name('mechanics');
    Route::post('mechanics', [MechanicController::class, 'store'])->name('mechanics.store');
    Route::patch('mechanics/{mechanic}', [MechanicController::class, 'update'])->name('mechanics.update');
    Route::delete('mechanics/{mechanic}', [MechanicController::class, 'destroy'])->name('mechanics.destroy');
    Route::post('mechanics/{mechanic}/time-off', [TimeOffController::class, 'store'])->name('time-off.store');
    Route::delete('time-off/{timeOff}', [TimeOffController::class, 'destroy'])->name('time-off.destroy');
    Route::post('closures', [ClosureController::class, 'store'])->name('closures.store');
    Route::delete('closures/{closure}', [ClosureController::class, 'destroy'])->name('closures.destroy');

    Route::get('customers', [CustomerController::class, 'index'])->name('customers');
    Route::get('customers/search', [CustomerController::class, 'search'])->name('customers.search');
    Route::post('customers', [CustomerController::class, 'store'])->name('customers.store');
    Route::patch('customers/{customer}', [CustomerController::class, 'update'])->name('customers.update');
    Route::delete('customers/{customer}', [CustomerController::class, 'destroy'])->name('customers.destroy');
    Route::post('customers/{customer}/vehicles', [VehicleController::class, 'store'])->name('vehicles.store');
    Route::patch('vehicles/{vehicle}', [VehicleController::class, 'update'])->name('vehicles.update');
    Route::delete('vehicles/{vehicle}', [VehicleController::class, 'destroy'])->name('vehicles.destroy');

    Route::get('calendar', [CalendarController::class, 'index'])->name('calendar');
    Route::get('calendar/slots', [CalendarController::class, 'slots'])->name('calendar.slots');
    Route::get('calendar/check', [CalendarController::class, 'check'])->name('calendar.check');

    Route::post('jobs', [WorkOrderController::class, 'store'])->name('jobs.store');
    Route::patch('jobs/{workOrder}', [WorkOrderController::class, 'update'])->name('jobs.update');
    Route::delete('jobs/{workOrder}', [WorkOrderController::class, 'destroy'])->name('jobs.destroy');
    Route::post('jobs/{workOrder}/duration', [WorkOrderController::class, 'duration'])->name('jobs.duration');
    Route::post('jobs/{workOrder}/status', [WorkOrderController::class, 'status'])->name('jobs.status');
    Route::post('jobs/{workOrder}/informed', [WorkOrderController::class, 'informed'])->name('jobs.informed');
    Route::post('jobs/{workOrder}/move', [WorkOrderController::class, 'move'])->name('jobs.move');
    Route::post('jobs/{workOrder}/undo-move', [WorkOrderController::class, 'undoMove'])->name('jobs.undo-move');

    Route::get('jobs', [JobController::class, 'index'])->name('jobs');
    Route::get('jobs/{workOrder}', [JobController::class, 'show'])->name('jobs.show');
    Route::get('jobs/{workOrder}/card', [JobController::class, 'card'])->name('jobs.card');
    Route::post('jobs/{workOrder}/lines', [WorkOrderLineController::class, 'store'])->name('lines.store');
    Route::patch('lines/{workOrderLine}', [WorkOrderLineController::class, 'update'])->name('lines.update');
    Route::delete('lines/{workOrderLine}', [WorkOrderLineController::class, 'destroy'])->name('lines.destroy');

    Route::get('quotes', [QuoteController::class, 'index'])->name('quotes');
    Route::post('quotes', [QuoteController::class, 'store'])->name('quotes.store');
    Route::get('quotes/{quote}', [QuoteController::class, 'show'])->name('quotes.show');
    Route::patch('quotes/{quote}', [QuoteController::class, 'update'])->name('quotes.update');
    Route::delete('quotes/{quote}', [QuoteController::class, 'destroy'])->name('quotes.destroy');
    Route::post('quotes/{quote}/status', [QuoteController::class, 'status'])->name('quotes.status');
    Route::get('quotes/{quote}/print', [QuoteController::class, 'print'])->name('quotes.print');
    Route::get('quotes/{quote}/book', [QuoteController::class, 'book'])->name('quotes.book');
    Route::post('quotes/{quote}/attach/{workOrder}', [QuoteController::class, 'attach'])->name('quotes.attach');
    Route::post('quotes/{quote}/lines', [QuoteController::class, 'storeLine'])->name('quote-lines.store');
    Route::patch('quote-lines/{quoteLine}', [QuoteController::class, 'updateLine'])->name('quote-lines.update');
    Route::delete('quote-lines/{quoteLine}', [QuoteController::class, 'destroyLine'])->name('quote-lines.destroy');

    Route::get('invoices', [InvoiceController::class, 'index'])->name('invoices');
    Route::post('jobs/{workOrder}/invoice', [InvoiceController::class, 'store'])->name('invoices.store');
    Route::get('invoices/{invoice}', [InvoiceController::class, 'show'])->name('invoices.show');
    Route::post('invoices/{invoice}/void', [InvoiceController::class, 'void'])->name('invoices.void');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
