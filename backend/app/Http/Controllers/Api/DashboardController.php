<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __invoke()
    {
        $today = now()->toDateString();
        $alertDays = (int) Setting::get('expiry_alert_days', 90);

        $todaySales = Sale::whereDate('created_at', $today);
        $monthSales = Sale::where('created_at', '>=', now()->startOfMonth());

        $trend = Sale::selectRaw('DATE(created_at) as day, SUM(grand_total) as total, COUNT(*) as bills')
            ->where('created_at', '>=', now()->subDays(13)->startOfDay())
            ->groupBy('day')->orderBy('day')->get()->keyBy('day');
        $days = collect(range(13, 0))->map(function ($i) use ($trend) {
            $d = now()->subDays($i)->toDateString();

            return ['day' => $d, 'total' => (float) ($trend[$d]->total ?? 0), 'bills' => (int) ($trend[$d]->bills ?? 0)];
        });

        $lowStock = Product::query()->select('products.*')->withStock()->where('is_active', true)
            ->lowStock()->orderBy('total_stock')->limit(8)->get();

        $profit = SaleItem::whereHas('sale', fn ($q) => $q->where('created_at', '>=', now()->startOfMonth()))
            ->selectRaw('SUM(taxable_amount - (cost_price * quantity)) as p')->value('p');

        return [
            'today' => ['sales' => (float) (clone $todaySales)->sum('grand_total'), 'bills' => (clone $todaySales)->count()],
            'month' => ['sales' => (float) (clone $monthSales)->sum('grand_total'), 'bills' => (clone $monthSales)->count(), 'profit' => round((float) $profit, 2)],
            'receivables' => (float) Customer::sum('credit_balance'),
            'products' => Product::where('is_active', true)->count(),
            'stock_value' => (float) Batch::sellable()->sum(DB::raw('quantity * purchase_price')),
            'expiring_count' => Batch::sellable()->whereDate('expiry_date', '<=', now()->addDays($alertDays)->toDateString())->count(),
            'expired_count' => Batch::where('quantity', '>', 0)->whereDate('expiry_date', '<=', $today)->count(),
            'low_stock_count' => Product::where('is_active', true)->lowStock()->count(),
            'trend' => $days,
            'payment_split' => DB::table('payments')->join('sales', 'sales.id', '=', 'payments.sale_id')
                ->where('sales.created_at', '>=', now()->startOfMonth())
                ->selectRaw('payments.method, SUM(payments.amount) as total')->groupBy('payments.method')->get(),
            'top_products' => SaleItem::selectRaw('product_name, SUM(quantity) as qty, SUM(line_total) as revenue')
                ->whereHas('sale', fn ($q) => $q->where('created_at', '>=', now()->subDays(30)))
                ->groupBy('product_name')->orderByDesc('revenue')->limit(5)->get(),
            'low_stock' => $lowStock,
            'expiring' => Batch::sellable()->with('product:id,name')->whereDate('expiry_date', '<=', now()->addDays($alertDays)->toDateString())->orderBy('expiry_date')->limit(8)->get(),
            'recent_sales' => Sale::with('customer:id,name')->latest()->limit(6)->get(['id', 'invoice_no', 'customer_id', 'customer_name', 'grand_total', 'payment_status', 'created_at']),
        ];
    }
}
