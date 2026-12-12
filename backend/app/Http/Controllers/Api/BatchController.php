<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\StockMovement;
use App\Services\InventoryService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class BatchController extends Controller
{
    /** ?filter=expired|expiring&days=90 */
    public function index(Request $request)
    {
        $q = Batch::query()->with('product:id,name,generic_name,rack_location,unit', 'supplier:id,name')->where('quantity', '>', 0);
        $today = now()->toDateString();

        match ($request->query('filter')) {
            'expired' => $q->whereDate('expiry_date', '<=', $today),
            'expiring' => $q->whereDate('expiry_date', '>', $today)->whereDate('expiry_date', '<=', now()->addDays((int) $request->query('days', 90))->toDateString()),
            default => null,
        };
        if ($s = $request->query('search')) {
            $q->where(fn ($w) => $w->where('batch_no', 'like', "%{$s}%")->orWhereHas('product', fn ($p) => $p->where('name', 'like', "%{$s}%")));
        }

        return $q->orderBy('expiry_date')->paginate((int) $request->query('per_page', 25));
    }

    public function update(Request $request, Batch $batch)
    {
        $batch->update($request->validate([
            'mrp' => 'required|numeric|min:0',
            'selling_price' => 'required|numeric|min:0|lte:mrp',
            'expiry_date' => 'required|date',
        ]));

        return $batch;
    }

    /** Manual stock adjustment: damage, expiry write-off, physical count correction. */
    public function adjust(Request $request, Batch $batch)
    {
        $data = $request->validate([
            'quantity' => 'required|integer|not_in:0',
            'type' => ['required', Rule::in(['adjustment', 'expired', 'damaged'])],
            'note' => 'nullable|string|max:255',
        ]);

        return DB::transaction(function () use ($batch, $data) {
            $batch = Batch::lockForUpdate()->findOrFail($batch->id);
            if ($batch->quantity + $data['quantity'] < 0) {
                abort(422, 'Adjustment would make stock negative.');
            }
            InventoryService::move($batch, (int) $data['quantity'], $data['type'], null, $data['note'] ?? null);

            return $batch->fresh();
        });
    }

    public function movements(Request $request)
    {
        $q = StockMovement::query()->with('product:id,name', 'batch:id,batch_no', 'user:id,name')->latest();
        if ($t = $request->query('type')) {
            $q->where('type', $t);
        }

        return $q->paginate((int) $request->query('per_page', 30));
    }
}
