<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\Supplier;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Stock-in from a supplier invoice: creates/updates batches and increases stock. */
class PurchaseService
{
    public function create(array $data): Purchase
    {
        return DB::transaction(function () use ($data) {
            $purchase = Purchase::create([
                'purchase_no' => DocumentNumber::next('purchases', 'purchase_no', 'purchase_prefix', 'PUR'),
                'supplier_id' => $data['supplier_id'],
                'user_id' => auth()->id(),
                'supplier_invoice_no' => $data['supplier_invoice_no'] ?? null,
                'invoice_date' => $data['invoice_date'],
                'notes' => $data['notes'] ?? null,
            ]);

            $subtotal = 0;
            $taxTotal = 0;

            foreach ($data['items'] as $item) {
                $product = Product::findOrFail($item['product_id']);
                $gst = (float) ($item['gst_rate'] ?? $product->gst_rate);
                $qty = (int) $item['quantity'];
                $free = (int) ($item['free_quantity'] ?? 0);
                $base = round($item['purchase_price'] * $qty, 2);
                $tax = round($base * $gst / 100, 2);

                $batchNo = strtoupper(trim($item['batch_no']));
                $batch = Batch::lockForUpdate()->firstOrNew(['product_id' => $product->id, 'batch_no' => $batchNo]);

                // One manufacturing batch has exactly one expiry. If the "same" batch number arrives with a
                // different expiry it is either a typing mistake or a different batch — never merge them.
                if ($batch->exists && $batch->expiry_date->toDateString() !== \Carbon\Carbon::parse($item['expiry_date'])->toDateString()) {
                    throw ValidationException::withMessages([
                        'items' => "{$product->name}: batch {$batchNo} already exists with expiry {$batch->expiry_date->format('m/Y')}, "
                            .'but this entry says '.\Carbon\Carbon::parse($item['expiry_date'])->format('m/Y').'. Check the batch number and expiry printed on the pack.',
                    ]);
                }
                $batch->fill([
                    'supplier_id' => $data['supplier_id'],
                    'purchase_id' => $batch->purchase_id ?? $purchase->id,
                    'mfg_date' => $item['mfg_date'] ?? $batch->mfg_date,
                    'expiry_date' => $item['expiry_date'],
                    'mrp' => $item['mrp'],
                    'purchase_price' => $item['purchase_price'],
                    'selling_price' => $item['selling_price'] ?? $item['mrp'],
                ]);
                $batch->quantity = $batch->quantity ?? 0;
                $batch->save();

                $purchase->items()->create([
                    'product_id' => $product->id,
                    'batch_id' => $batch->id,
                    'batch_no' => $batchNo,
                    'expiry_date' => $item['expiry_date'],
                    'quantity' => $qty,
                    'free_quantity' => $free,
                    'purchase_price' => $item['purchase_price'],
                    'mrp' => $item['mrp'],
                    'gst_rate' => $gst,
                    'tax_amount' => $tax,
                    'line_total' => $base + $tax,
                ]);

                InventoryService::move($batch, $qty + $free, 'purchase', $purchase, $purchase->purchase_no);

                $subtotal += $base;
                $taxTotal += $tax;
            }

            $discount = (float) ($data['discount'] ?? 0);
            $grand = round($subtotal + $taxTotal - $discount, 2);
            $paid = min((float) ($data['paid_amount'] ?? 0), $grand);

            $purchase->update([
                'subtotal' => round($subtotal, 2),
                'tax_total' => round($taxTotal, 2),
                'discount' => $discount,
                'grand_total' => $grand,
                'paid_amount' => $paid,
                'payment_status' => $paid >= $grand ? 'paid' : ($paid > 0 ? 'partial' : 'unpaid'),
            ]);

            Supplier::whereKey($data['supplier_id'])->increment('outstanding', $grand - $paid);

            return $purchase->load('items.product', 'supplier');
        });
    }
}
