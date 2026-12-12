<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Purchase;
use App\Services\PurchaseService;
use Illuminate\Http\Request;

class PurchaseController extends Controller
{
    public function index(Request $request)
    {
        $q = Purchase::query()->with('supplier:id,name')->withCount('items')->latest();
        if ($s = $request->query('search')) {
            $q->where(fn ($w) => $w->where('purchase_no', 'like', "%{$s}%")->orWhere('supplier_invoice_no', 'like', "%{$s}%"));
        }

        return $q->paginate((int) $request->query('per_page', 20));
    }

    public function show(Purchase $purchase)
    {
        return $purchase->load('items.product:id,name,unit', 'supplier', 'user:id,name');
    }

    public function store(Request $request, PurchaseService $service)
    {
        $data = $request->validate([
            'supplier_id' => 'required|exists:suppliers,id',
            'supplier_invoice_no' => 'nullable|string|max:100',
            'invoice_date' => 'required|date',
            'discount' => 'nullable|numeric|min:0',
            'paid_amount' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.batch_no' => 'required|string|max:50',
            'items.*.expiry_date' => 'required|date|after:today',
            'items.*.mfg_date' => 'nullable|date|before_or_equal:today',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.free_quantity' => 'nullable|integer|min:0',
            'items.*.purchase_price' => 'required|numeric|min:0',
            'items.*.mrp' => 'required|numeric|min:0',
            'items.*.selling_price' => 'nullable|numeric|min:0',
            'items.*.gst_rate' => 'nullable|numeric|in:0,5,12,18,28',
        ]);

        return response()->json($service->create($data), 201);
    }
}
