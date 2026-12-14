<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\Product;
use App\Services\ScanCode;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request)
    {
        $q = Product::query()->select('products.*')->withStock()->with('category:id,name', 'manufacturer:id,name');

        if ($s = $request->query('search')) {
            $q->where(fn ($w) => $w->where('name', 'like', "%{$s}%")
                ->orWhere('generic_name', 'like', "%{$s}%")
                ->orWhere('barcode', $s)
                ->orWhere('sku', $s));
        }
        if ($c = $request->query('category_id')) {
            $q->where('category_id', $c);
        }
        if ($sch = $request->query('schedule')) {
            $q->where('schedule', $sch);
        }
        if ($request->query('stock') === 'low') {
            $q->lowStock();
        } elseif ($request->query('stock') === 'out') {
            $q->outOfStock();
        }

        return $q->orderBy('name')->paginate((int) $request->query('per_page', 25));
    }

    /** Fast search for the POS screen: active products with sellable batches. */
    public function posSearch(Request $request)
    {
        $s = trim((string) $request->query('q', ''));
        if ($s === '') {
            return [];
        }

        return Product::query()->select('products.*')->withStock()
            ->where('is_active', true)
            ->where(fn ($w) => $w->where('name', 'like', "%{$s}%")->orWhere('generic_name', 'like', "%{$s}%")->orWhere('barcode', $s)->orWhere('sku', $s))
            ->with(['sellableBatches:id,product_id,batch_no,expiry_date,mrp,selling_price,quantity'])
            ->orderBy('name')->limit(15)->get();
    }

    /**
     * Scan → product. Understands plain barcodes/SKU, MediPOS batch labels (MPB…) and GS1 2D codes
     * (DataMatrix/QR with GTIN + batch + expiry). When the scanned code identifies the exact batch
     * of the physical pack, `matched_batch` is returned so the POS bills that batch, not just FEFO.
     *
     * The code may come as a path segment or as ?code= (needed for GS1 codes with separators).
     */
    public function lookup(Request $request, ?string $code = null)
    {
        $code = (string) ($request->query('code') ?? $code);
        $scan = ScanCode::parse($code);
        $with = ['sellableBatches:id,product_id,batch_no,expiry_date,mrp,selling_price,quantity'];
        $base = fn () => Product::query()->select('products.*')->withStock()->where('is_active', true)->with($with);

        $matched = null;
        $notice = null;

        if ($scan->type === 'batch_label') {
            $matched = Batch::find($scan->batchId);
            $product = $matched ? $base()->find($matched->product_id) : null;
        } else {
            $product = $base()->where(function ($w) use ($scan) {
                $w->whereIn('barcode', $scan->barcodeCandidates())->orWhere('sku', $scan->raw);
            })->first();

            if ($product && $scan->type === 'gs1' && $scan->batchNo) {
                $candidates = $scan->batchCandidates();
                $matched = Batch::where('product_id', $product->id)->whereIn('batch_no', $candidates)->get()
                    ->sortBy(fn ($b) => array_search($b->batch_no, $candidates))->first();
                if (! $matched) {
                    $notice = "Batch {$scan->batchNo}".($scan->expiry ? ' (exp '.date('m/y', strtotime($scan->expiry)).')' : '')
                        .' is not in stock records — check the purchase entry. Billing from the earliest-expiry batch instead.';
                }
            }
        }

        if (! $product) {
            return response()->json(['message' => "No product found for code {$code}"], 404);
        }

        if ($matched) {
            if ($matched->is_expired) {
                return response()->json([
                    'message' => "EXPIRED pack: {$product->name}, batch {$matched->batch_no}, expired on {$matched->expiry_date->format('d/m/Y')}. Do not sell — keep aside for return/write-off.",
                ], 422);
            }
            if ($matched->quantity <= 0) {
                $notice = "Batch {$matched->batch_no} shows 0 stock in the system — billing from another batch. Please verify stock.";
                $matched = null;
            }
        }

        $product->setAttribute('matched_batch_id', $matched?->id);
        $product->setAttribute('scan', ['type' => $scan->type, 'batch_no' => $scan->batchNo, 'expiry' => $scan->expiry, 'serial' => $scan->serial]);
        $product->setAttribute('scan_notice', $notice);

        return $product;
    }

    public function show(Product $product)
    {
        $product->load('category', 'manufacturer');
        $product->setAttribute('batches', $product->batches()->with('supplier:id,name')->orderBy('expiry_date')->get());
        $product->setAttribute('movements', $product->hasMany(\App\Models\StockMovement::class)->getQuery()->with('user:id,name', 'batch:id,batch_no')->latest()->limit(30)->get());

        return $product;
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);
        $product = Product::create($data);
        if (! $product->barcode) {
            $product->update(['barcode' => $this->ean13('2'.str_pad((string) $product->id, 11, '0', STR_PAD_LEFT))]);
        }

        return response()->json($product, 201);
    }

    public function update(Request $request, Product $product)
    {
        $product->update($this->validated($request, $product));

        return $product;
    }

    public function destroy(Product $product)
    {
        if ($product->batches()->where('quantity', '>', 0)->exists()) {
            $product->update(['is_active' => false]);

            return response()->json(['message' => 'Product has stock, so it was deactivated instead of deleted.']);
        }
        try {
            $product->delete();
        } catch (\Illuminate\Database\QueryException) {
            $product->update(['is_active' => false]);

            return response()->json(['message' => 'Product has sales history, so it was deactivated instead of deleted.']);
        }

        return response()->noContent();
    }

    private function validated(Request $request, ?Product $p = null): array
    {
        $data = $request->validate([
            'name' => 'required|string|max:200',
            'generic_name' => 'nullable|string|max:255',
            'category_id' => 'nullable|exists:categories,id',
            'manufacturer_id' => 'nullable|exists:manufacturers,id',
            'barcode' => ['nullable', 'string', 'max:64', Rule::unique('products')->ignore($p?->id)],
            'sku' => ['nullable', 'string', 'max:64', Rule::unique('products')->ignore($p?->id)],
            'hsn_code' => 'nullable|string|max:16',
            'dosage_form' => 'nullable|string|max:50',
            'strength' => 'nullable|string|max:50',
            'pack_size' => 'nullable|string|max:100',
            'unit' => 'nullable|string|max:30',
            'gst_rate' => ['required', Rule::in([0, 5, 12, 18, 28])],
            'schedule' => ['required', Rule::in(['OTC', 'G', 'H', 'H1', 'X'])],
            'requires_prescription' => 'boolean',
            'rack_location' => 'nullable|string|max:50',
            'reorder_level' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
        ]);
        if (in_array($data['schedule'], ['H', 'H1', 'X'], true)) {
            $data['requires_prescription'] = true;
        }

        return $data;
    }

    /** Build a valid EAN-13 from 12 digits (adds the check digit). */
    private function ean13(string $twelve): string
    {
        $sum = 0;
        foreach (str_split($twelve) as $i => $d) {
            $sum += (int) $d * ($i % 2 ? 3 : 1);
        }

        return $twelve.((10 - $sum % 10) % 10);
    }
}
