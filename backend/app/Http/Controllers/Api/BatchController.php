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

    /**
     * Batch traceability: where it came from (purchase/supplier) and exactly which invoices,
     * customers and doctors it went to. Used for recalls and expiry questions.
     */
    public function trace(Batch $batch)
    {
        $batch->load('product:id,name,generic_name,unit,barcode,schedule,rack_location', 'supplier:id,name,phone');
        $purchase = $batch->purchase_id ? \App\Models\Purchase::find($batch->purchase_id, ['id', 'purchase_no', 'supplier_invoice_no', 'invoice_date']) : null;

        $sales = \App\Models\SaleItem::query()
            ->where('batch_id', $batch->id)
            ->with('sale:id,invoice_no,created_at,customer_id,customer_name,customer_phone,doctor_id', 'sale.customer:id,name,phone', 'sale.doctor:id,name')
            ->latest('id')->limit(500)
            ->get(['id', 'sale_id', 'quantity', 'returned_quantity', 'unit_price', 'line_total']);

        $mv = StockMovement::where('batch_id', $batch->id);

        return [
            'batch' => $batch,
            'purchase' => $purchase,
            'summary' => [
                'purchased' => (int) (clone $mv)->where('type', 'purchase')->sum('quantity'),
                'sold' => (int) -(clone $mv)->where('type', 'sale')->sum('quantity'),
                'returned' => (int) (clone $mv)->where('type', 'sale_return')->sum('quantity'),
                'written_off' => (int) -(clone $mv)->whereIn('type', ['expired', 'damaged'])->sum('quantity'),
                'adjusted' => (int) (clone $mv)->where('type', 'adjustment')->sum('quantity'),
                'in_stock' => $batch->quantity,
                'customers' => $sales->pluck('sale.customer_id')->filter()->unique()->count(),
            ],
            'sales' => $sales,
            'movements' => (clone $mv)->with('user:id,name')->latest('id')->limit(100)->get(),
        ];
    }

    /** Labels for a batch: MPB code identifies the exact batch when scanned at the POS. */
    public function label(Batch $batch)
    {
        $batch->load('product:id,name,unit,pack_size');

        return [
            'code' => 'MPB'.str_pad((string) $batch->id, 6, '0', STR_PAD_LEFT),
            'batch' => $batch,
        ];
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
