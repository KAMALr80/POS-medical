<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('description')->nullable();
            $table->timestamps();
        });

        Schema::create('manufacturers', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('country')->nullable();
            $table->timestamps();
        });

        Schema::create('suppliers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('contact_person')->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('email')->nullable();
            $table->string('gstin', 20)->nullable();
            $table->string('drug_license_no')->nullable();
            $table->text('address')->nullable();
            $table->decimal('outstanding', 12, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('phone', 20)->nullable()->unique();
            $table->string('email')->nullable();
            $table->string('gstin', 20)->nullable();
            $table->text('address')->nullable();
            $table->date('dob')->nullable();
            $table->decimal('credit_balance', 12, 2)->default(0); // amount customer owes
            $table->unsignedInteger('loyalty_points')->default(0);
            $table->timestamps();
        });

        Schema::create('doctors', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('registration_no')->nullable();
            $table->string('specialization')->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('clinic')->nullable();
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('generic_name')->nullable();     // salt / composition
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('manufacturer_id')->nullable()->constrained()->nullOnDelete();
            $table->string('barcode', 64)->nullable()->unique();
            $table->string('sku', 64)->nullable()->unique();
            $table->string('hsn_code', 16)->nullable();
            $table->string('dosage_form')->nullable();      // Tablet, Capsule, Syrup...
            $table->string('strength')->nullable();         // 500 mg
            $table->string('pack_size')->nullable();        // 10 Tablets / Strip
            $table->string('unit')->default('Strip');       // selling unit
            $table->decimal('gst_rate', 5, 2)->default(12);
            $table->string('schedule', 4)->default('OTC');  // OTC | G | H | H1 | X
            $table->boolean('requires_prescription')->default(false);
            $table->string('rack_location')->nullable();
            $table->unsignedInteger('reorder_level')->default(10);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index(['name', 'generic_name']);
        });

        Schema::create('purchases', function (Blueprint $table) {
            $table->id();
            $table->string('purchase_no')->unique();
            $table->foreignId('supplier_id')->constrained();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('supplier_invoice_no')->nullable();
            $table->date('invoice_date');
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->decimal('tax_total', 12, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('grand_total', 12, 2)->default(0);
            $table->decimal('paid_amount', 12, 2)->default(0);
            $table->string('payment_status')->default('unpaid'); // paid | partial | unpaid
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('purchase_id')->nullable()->constrained()->nullOnDelete();
            $table->string('batch_no');
            $table->date('mfg_date')->nullable();
            $table->date('expiry_date');
            $table->decimal('mrp', 10, 2);                 // GST inclusive MRP per unit
            $table->decimal('purchase_price', 10, 2)->default(0);
            $table->decimal('selling_price', 10, 2);        // usually <= MRP, GST inclusive
            $table->integer('quantity')->default(0);
            $table->timestamps();
            $table->unique(['product_id', 'batch_no']);
            $table->index('expiry_date');
        });

        Schema::create('purchase_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained();
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->string('batch_no');
            $table->date('expiry_date');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('free_quantity')->default(0);
            $table->decimal('purchase_price', 10, 2);       // excl. GST
            $table->decimal('mrp', 10, 2);
            $table->decimal('gst_rate', 5, 2);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('line_total', 12, 2);
            $table->timestamps();
        });

        Schema::create('sales', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_no')->unique();
            $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('doctor_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('customer_name')->nullable();     // walk-in name
            $table->string('customer_phone', 20)->nullable();
            $table->string('prescription_no')->nullable();
            $table->decimal('gross_amount', 12, 2)->default(0);   // sum of price*qty (incl. GST)
            $table->decimal('discount_total', 12, 2)->default(0);
            $table->decimal('taxable_amount', 12, 2)->default(0);
            $table->decimal('cgst_total', 12, 2)->default(0);
            $table->decimal('sgst_total', 12, 2)->default(0);
            $table->decimal('tax_total', 12, 2)->default(0);
            $table->decimal('round_off', 6, 2)->default(0);
            $table->decimal('grand_total', 12, 2)->default(0);
            $table->decimal('paid_amount', 12, 2)->default(0);
            $table->decimal('change_amount', 12, 2)->default(0);
            $table->decimal('due_amount', 12, 2)->default(0);
            $table->string('payment_status')->default('paid');   // paid | partial | unpaid
            $table->string('status')->default('completed');      // completed | partially_returned | returned
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index('created_at');
        });

        Schema::create('sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained();
            $table->foreignId('batch_id')->constrained();
            $table->string('product_name');
            $table->string('batch_no');
            $table->date('expiry_date');
            $table->string('hsn_code', 16)->nullable();
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('returned_quantity')->default(0);
            $table->decimal('mrp', 10, 2);
            $table->decimal('unit_price', 10, 2);           // GST inclusive
            $table->decimal('discount_percent', 5, 2)->default(0);
            $table->decimal('discount_amount', 12, 2)->default(0);
            $table->decimal('gst_rate', 5, 2);
            $table->decimal('taxable_amount', 12, 2);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('line_total', 12, 2);
            $table->decimal('cost_price', 10, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $table->string('method');                        // cash | card | upi | wallet | credit
            $table->decimal('amount', 12, 2);
            $table->string('reference')->nullable();         // card last-4 / UPI txn id
            $table->timestamps();
        });

        Schema::create('sale_returns', function (Blueprint $table) {
            $table->id();
            $table->string('return_no')->unique();
            $table->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('refund_amount', 12, 2);
            $table->string('refund_method')->default('cash');
            $table->string('reason')->nullable();
            $table->timestamps();
        });

        Schema::create('sale_return_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_return_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sale_item_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('quantity');
            $table->decimal('amount', 12, 2);
            $table->timestamps();
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('type');          // purchase | sale | sale_return | adjustment | expired | damaged
            $table->integer('quantity');     // + in / - out
            $table->integer('balance_after')->default(0);
            $table->nullableMorphs('reference');
            $table->string('note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach ([
            'stock_movements', 'sale_return_items', 'sale_returns', 'payments', 'sale_items', 'sales',
            'purchase_items', 'batches', 'purchases', 'products', 'doctors', 'customers', 'suppliers',
            'manufacturers', 'categories', 'settings',
        ] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
