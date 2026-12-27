<?php

namespace App\Http\Controllers;

use App\Http\Concerns\ValidatesLines;
use App\Models\ActivityLog;
use App\Models\WorkOrder;
use App\Models\WorkOrderLine;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** Labour and parts lines of a job. Locked while the job has an invoice that is not voided. */
class WorkOrderLineController extends Controller
{
    use ValidatesLines;

    public function store(Request $request, WorkOrder $workOrder): RedirectResponse
    {
        if ($locked = $this->locked($workOrder)) {
            return $locked;
        }
        $v = $this->validatedLine($request);
        $line = $workOrder->lines()->create($v + ['sort_order' => (int) $workOrder->lines()->max('sort_order') + 1]);
        ActivityLog::record('job.line_added', $workOrder, ['description' => $line->description]);

        return back()->with('status', 'saved');
    }

    public function update(Request $request, WorkOrderLine $workOrderLine): RedirectResponse
    {
        if ($locked = $this->locked($workOrderLine->workOrder)) {
            return $locked;
        }
        $workOrderLine->update($this->validatedLine($request));

        return back()->with('status', 'saved');
    }

    public function destroy(WorkOrderLine $workOrderLine): RedirectResponse
    {
        $job = $workOrderLine->workOrder;
        if ($locked = $this->locked($job)) {
            return $locked;
        }
        $workOrderLine->delete();
        ActivityLog::record('job.line_removed', $job, ['description' => $workOrderLine->description]);

        return back()->with('status', 'saved');
    }

    private function locked(WorkOrder $job): ?RedirectResponse
    {
        return $job->invoices()->whereNull('voided_at')->exists()
            ? back()->withErrors(['lines' => __('The job has an invoice. Void it to change the lines.')])
            : null;
    }
}
