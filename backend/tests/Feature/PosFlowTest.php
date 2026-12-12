<?php

namespace Tests\Feature;

use App\Models\Batch;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PosFlowTest extends TestCase
{
    use RefreshDatabase;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs(User::factory()->create(['role' => 'pharmacist']));

        $this->product = Product::create(['name' => 'Dolo 650', 'barcode' => '8901234567890', 'gst_rate' => 12, 'schedule' => 'OTC', 'unit' => 'Strip']);
        // later expiry, created first
        Batch::create(['product_id' => $this->product->id, 'batch_no' => 'LATE', 'expiry_date' => now()->addYear(), 'mrp' => 33.60, 'selling_price' => 33.60, 'purchase_price' => 20, 'quantity' => 10]);
        // earlier expiry → must be sold first (FEFO)
        Batch::create(['product_id' => $this->product->id, 'batch_no' => 'EARLY', 'expiry_date' => now()->addMonths(2), 'mrp' => 33.60, 'selling_price' => 33.60, 'purchase_price' => 20, 'quantity' => 3]);
        // expired → never sellable
        Batch::create(['product_id' => $this->product->id, 'batch_no' => 'EXPIRED', 'expiry_date' => now()->subDay(), 'mrp' => 33.60, 'selling_price' => 33.60, 'purchase_price' => 20, 'quantity' => 50]);
    }

    public function test_barcode_lookup_returns_only_sellable_batches_in_fefo_order(): void
    {
        $this->getJson('/api/pos/lookup/8901234567890')
            ->assertOk()
            ->assertJsonPath('total_stock', 13)
            ->assertJsonPath('sellable_batches.0.batch_no', 'EARLY')
            ->assertJsonCount(2, 'sellable_batches');

        $this->getJson('/api/pos/lookup/0000')->assertNotFound();
    }

    public function test_sale_allocates_fefo_computes_inclusive_gst_and_returns_change(): void
    {
        $res = $this->postJson('/api/sales', [
            'items' => [['product_id' => $this->product->id, 'quantity' => 5]],
            'payments' => [['method' => 'cash', 'amount' => 200]],
        ])->assertCreated();

        // 5 × 33.60 = 168.00 incl. 12% GST → taxable 150.00, tax 18.00
        $res->assertJsonPath('grand_total', 168)
            ->assertJsonPath('taxable_amount', 150)
            ->assertJsonPath('tax_total', 18)
            ->assertJsonPath('change_amount', 32)
            ->assertJsonPath('payment_status', 'paid')
            ->assertJsonPath('payments.0.amount', 168);

        // 3 from EARLY, 2 from LATE, expired untouched
        $this->assertSame(0, Batch::where('batch_no', 'EARLY')->value('quantity'));
        $this->assertSame(8, Batch::where('batch_no', 'LATE')->value('quantity'));
        $this->assertSame(50, Batch::where('batch_no', 'EXPIRED')->value('quantity'));
        $this->assertDatabaseCount('sale_items', 2);
        $this->assertDatabaseCount('stock_movements', 2);
    }

    public function test_cannot_oversell_or_sell_expired_batch(): void
    {
        $this->postJson('/api/sales', ['items' => [['product_id' => $this->product->id, 'quantity' => 14]], 'payments' => [['method' => 'cash', 'amount' => 1000]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items');

        $expired = Batch::where('batch_no', 'EXPIRED')->first();
        $this->postJson('/api/sales', ['items' => [['product_id' => $this->product->id, 'batch_id' => $expired->id, 'quantity' => 1]], 'payments' => [['method' => 'cash', 'amount' => 100]]])
            ->assertUnprocessable();
    }

    public function test_schedule_h1_requires_prescription(): void
    {
        $this->product->update(['schedule' => 'H1', 'requires_prescription' => true]);
        $payload = ['items' => [['product_id' => $this->product->id, 'quantity' => 1]], 'payments' => [['method' => 'upi', 'amount' => 34]]];

        $this->postJson('/api/sales', $payload)->assertUnprocessable()->assertJsonValidationErrors('prescription_no');
        $this->postJson('/api/sales', $payload + ['prescription_no' => 'RX-1'])->assertCreated();
    }

    public function test_short_payment_needs_customer_and_goes_to_credit(): void
    {
        $payload = ['items' => [['product_id' => $this->product->id, 'quantity' => 3]], 'payments' => [['method' => 'cash', 'amount' => 50]]];
        $this->postJson('/api/sales', $payload)->assertUnprocessable()->assertJsonValidationErrors('payments');

        $c = Customer::create(['name' => 'Amit', 'phone' => '9876500001']);
        $this->postJson('/api/sales', $payload + ['customer_id' => $c->id])
            ->assertCreated()->assertJsonPath('due_amount', 51)->assertJsonPath('payment_status', 'partial');
        $this->assertEquals(51, $c->fresh()->credit_balance);
    }

    public function test_return_restocks_and_refunds(): void
    {
        $sale = $this->postJson('/api/sales', ['items' => [['product_id' => $this->product->id, 'quantity' => 2]], 'payments' => [['method' => 'card', 'amount' => 67]]])->json();
        $item = $sale['items'][0];

        $this->postJson("/api/sales/{$sale['id']}/return", ['refund_method' => 'cash', 'items' => [['sale_item_id' => $item['id'], 'quantity' => 1]]])
            ->assertCreated()->assertJsonPath('refund_amount', 33.6);
        $this->assertSame(2, Batch::where('batch_no', 'EARLY')->value('quantity'));

        $this->postJson("/api/sales/{$sale['id']}/return", ['refund_method' => 'cash', 'items' => [['sale_item_id' => $item['id'], 'quantity' => 5]]])
            ->assertUnprocessable();
    }

    public function test_purchase_creates_batch_and_adds_stock_including_free_qty(): void
    {
        $s = Supplier::create(['name' => 'Distributor']);
        $this->postJson('/api/purchases', [
            'supplier_id' => $s->id, 'invoice_date' => now()->toDateString(), 'paid_amount' => 0,
            'items' => [['product_id' => $this->product->id, 'batch_no' => 'NEW1', 'expiry_date' => now()->addYears(2)->toDateString(), 'quantity' => 20, 'free_quantity' => 2, 'purchase_price' => 20, 'mrp' => 35]],
        ])->assertCreated()->assertJsonPath('grand_total', 448)->assertJsonPath('payment_status', 'unpaid');

        $this->assertSame(22, Batch::where('batch_no', 'NEW1')->value('quantity'));
        $this->assertEquals(448, $s->fresh()->outstanding);
    }

    public function test_cashier_cannot_manage_inventory(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'cashier']));
        $this->postJson('/api/products', ['name' => 'X', 'gst_rate' => 12, 'schedule' => 'OTC'])->assertForbidden();
        $this->getJson('/api/pos/search?q=dolo')->assertOk()->assertJsonCount(1);
    }
}
