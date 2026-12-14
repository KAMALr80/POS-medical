<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use App\Models\Setting;
use App\Services\ReturnService;
use App\Services\SaleService;
use Illuminate\Http\Request;

class SaleController extends Controller
{
    public function index(Request $request)
    {
        $q = Sale::query()->with('customer:id,name,phone', 'user:id,name', 'payments:id,sale_id,method,amount')->withCount('items')->latest();

        if ($s = $request->query('search')) {
            $q->where(fn ($w) => $w->where('invoice_no', 'like', "%{$s}%")
                ->orWhere('customer_name', 'like', "%{$s}%")
                ->orWhere('customer_phone', 'like', "%{$s}%")
                ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%{$s}%")->orWhere('phone', 'like', "%{$s}%"))
                ->orWhereHas('items', fn ($i) => $i->where('batch_no', $s)));
        }
        if ($from = $request->query('from')) {
            $q->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('to')) {
            $q->whereDate('created_at', '<=', $to);
        }
        if ($ps = $request->query('payment_status')) {
            $q->where('payment_status', $ps);
        }

        return $q->paginate((int) $request->query('per_page', 20));
    }

    public function store(Request $request, SaleService $service)
    {
        $data = $request->validate([
            'customer_id' => 'nullable|exists:customers,id',
            'customer_name' => 'nullable|string|max:150',
            'customer_phone' => 'nullable|string|max:20',
            'doctor_id' => 'nullable|exists:doctors,id',
            'prescription_no' => 'nullable|string|max:100',
            'discount_percent' => 'nullable|numeric|min:0|max:100',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.batch_id' => 'nullable|exists:batches,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.discount_percent' => 'nullable|numeric|min:0|max:100',
            'items.*.unit_price' => 'nullable|numeric|min:0',
            'payments' => 'required|array|min:1',
            'payments.*.method' => 'required|in:cash,card,upi,wallet,credit',
            'payments.*.amount' => 'required|numeric|min:0',
            'payments.*.reference' => 'nullable|string|max:100',
        ]);

        return response()->json($service->create($data), 201);
    }

    public function show(Sale $sale)
    {
        return $sale->load('items.product:id,name,generic_name,schedule,pack_size,manufacturer_id', 'items.product.manufacturer:id,name', 'payments', 'customer', 'doctor', 'user:id,name', 'returns.items');
    }

    /** Everything needed to render / print a tax invoice. */
    public function invoice(Sale $sale)
    {
        $sale = $this->show($sale);
        $gst = $sale->items->groupBy(fn ($i) => (string) (float) $i->gst_rate)->map(fn ($rows, $rate) => [
            'rate' => (float) $rate,
            'taxable' => round($rows->sum('taxable_amount'), 2),
            'cgst' => round($rows->sum('tax_amount') / 2, 2),
            'sgst' => round($rows->sum('tax_amount') / 2, 2),
            'tax' => round($rows->sum('tax_amount'), 2),
        ])->values();

        return [
            'sale' => $sale,
            'store' => Setting::allAsArray(),
            'gst_summary' => $gst,
            'amount_in_words' => self::inWords((int) round($sale->grand_total)),
        ];
    }

    public function return(Request $request, Sale $sale, ReturnService $service)
    {
        $data = $request->validate([
            'refund_method' => 'required|in:cash,card,upi,credit',
            'reason' => 'nullable|string|max:255',
            'items' => 'required|array|min:1',
            'items.*.sale_item_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:0',
        ]);

        return response()->json($service->create($sale, $data), 201);
    }

    /** Indian numbering words: 1,25,430 → "One Lakh Twenty Five Thousand Four Hundred Thirty". */
    public static function inWords(int $n): string
    {
        if ($n === 0) {
            return 'Rupees Zero Only';
        }
        $ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
        $tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
        $two = fn ($x) => $x < 20 ? $ones[$x] : trim($tens[intdiv($x, 10)].' '.$ones[$x % 10]);
        $parts = [];
        foreach ([[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']] as [$div, $label]) {
            if ($n >= $div) {
                $parts[] = $two(intdiv($n, $div)).' '.$label;
                $n %= $div;
            }
        }
        if ($n > 0) {
            $parts[] = $two($n);
        }

        return 'Rupees '.implode(' ', $parts).' Only';
    }
}
