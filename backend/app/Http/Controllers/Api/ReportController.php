<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SaleReturn;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    private function range(Request $r): array
    {
        return [$r->query('from', now()->startOfMonth()->toDateString()), $r->query('to', now()->toDateString())];
    }

    public function sales(Request $request)
    {
        [$from, $to] = $this->range($request);
        $base = Sale::whereDate('sales.created_at', '>=', $from)->whereDate('sales.created_at', '<=', $to);

        return [
            'from' => $from, 'to' => $to,
            'summary' => (clone $base)->selectRaw('COUNT(*) bills, COALESCE(SUM(grand_total),0) total, COALESCE(SUM(discount_total),0) discount, COALESCE(SUM(taxable_amount),0) taxable, COALESCE(SUM(tax_total),0) tax, COALESCE(SUM(due_amount),0) due')->first(),
            'returns' => (float) SaleReturn::whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to)->sum('refund_amount'),
            'daily' => (clone $base)->selectRaw('DATE(sales.created_at) day, COUNT(*) bills, SUM(grand_total) total, SUM(tax_total) tax')->groupBy('day')->orderBy('day')->get(),
            'by_payment' => DB::table('payments')->join('sales', 'sales.id', '=', 'payments.sale_id')
                ->whereDate('sales.created_at', '>=', $from)->whereDate('sales.created_at', '<=', $to)
                ->selectRaw('method, SUM(payments.amount) total, COUNT(*) count')->groupBy('method')->get(),
            'by_user' => (clone $base)->join('users', 'users.id', '=', 'sales.user_id')->selectRaw('users.name, COUNT(*) bills, SUM(sales.grand_total) total')->groupBy('users.name')->get(),
            'top_products' => SaleItem::whereHas('sale', fn ($q) => $q->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to))
                ->selectRaw('product_name, SUM(quantity) qty, SUM(line_total) revenue, SUM(taxable_amount - cost_price*quantity) profit')
                ->groupBy('product_name')->orderByDesc('revenue')->limit(15)->get(),
        ];
    }

    /** GST report (GSTR-1 style rate-wise summary + HSN summary). */
    public function gst(Request $request)
    {
        [$from, $to] = $this->range($request);
        $items = SaleItem::whereHas('sale', fn ($q) => $q->whereDate('created_at', '>=', $from)->whereDate('created_at', '<=', $to));

        return [
            'from' => $from, 'to' => $to,
            'by_rate' => (clone $items)->selectRaw('gst_rate, SUM(taxable_amount) taxable, SUM(tax_amount)/2 cgst, SUM(tax_amount)/2 sgst, SUM(tax_amount) tax, SUM(line_total) total')->groupBy('gst_rate')->orderBy('gst_rate')->get(),
            'by_hsn' => (clone $items)->selectRaw('hsn_code, gst_rate, SUM(quantity) qty, SUM(taxable_amount) taxable, SUM(tax_amount) tax')->groupBy('hsn_code', 'gst_rate')->orderBy('hsn_code')->get(),
        ];
    }
}
