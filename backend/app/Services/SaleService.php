<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Sale;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Creates a sale (bill) end to end:
 *  - allocates stock batch-wise using FEFO (first-expiry-first-out) unless a batch is chosen
 *  - blocks expired batches and overselling
 *  - enforces prescriptions for Schedule H1 / X drugs
 *  - computes GST from tax-inclusive prices (MRP is GST inclusive in India), CGST/SGST split
 *  - records split payments (cash / card / UPI / wallet / credit) and change
 *  - decrements stock and writes stock movements
 */
class SaleService
{
    public function create(array $data): Sale
    {
        return DB::transaction(function () use ($data) {
            $lines = [];
            $rxNeeded = [];

            foreach ($data['items'] as $item) {
                $product = Product::findOrFail($item['product_id']);
                $qty = (int) $item['quantity'];
                $discPct = (float) ($item['discount_percent'] ?? $data['discount_percent'] ?? 0);

                if (in_array($product->schedule, ['H1', 'X'], true)) {
                    $rxNeeded[] = $product->name;
                }

                foreach ($this->allocate($product, $qty, $item['batch_id'] ?? null) as [$batch, $take]) {
                    $unit = isset($item['unit_price']) ? min((float) $item['unit_price'], $batch->mrp) : $batch->selling_price;
                    $lines[] = $this->line($product, $batch, $take, $unit, $discPct);
                }
            }

            if ($rxNeeded && empty($data['doctor_id']) && empty($data['prescription_no'])) {
                throw ValidationException::withMessages([
                    'prescription_no' => 'Prescription (doctor or Rx number) is mandatory for Schedule H1/X drugs: '.implode(', ', array_unique($rxNeeded)),
                ]);
            }

            $gross = round(array_sum(array_column($lines, 'gross')), 2);
            $discount = round(array_sum(array_column($lines, 'discount_amount')), 2);
            $taxable = round(array_sum(array_column($lines, 'taxable_amount')), 2);
            $tax = round(array_sum(array_column($lines, 'tax_amount')), 2);
            $net = round(array_sum(array_column($lines, 'line_total')), 2);
            $grand = round($net);
            $roundOff = round($grand - $net, 2);

            // ---- customer -------------------------------------------------
            $customerId = $data['customer_id'] ?? null;
            if (! $customerId && ! empty($data['customer_phone'])) {
                $customerId = Customer::firstOrCreate(
                    ['phone' => $data['customer_phone']],
                    ['name' => $data['customer_name'] ?: 'Walk-in Customer']
                )->id;
            }

            // ---- payments -------------------------------------------------
            $payments = collect($data['payments'] ?? []);
            $credit = round((float) $payments->where('method', 'credit')->sum('amount'), 2);
            $tendered = round((float) $payments->where('method', '!=', 'credit')->sum('amount'), 2);
            $cash = round((float) $payments->where('method', 'cash')->sum('amount'), 2);

            $nonCash = $tendered - $cash;
            if ($nonCash > $grand + 0.001) {
                throw ValidationException::withMessages(['payments' => 'Card/UPI amount cannot exceed the bill total.']);
            }

            $change = max(0, round($tendered + $credit - $grand, 2));
            if ($change > $cash + 0.001) {
                throw ValidationException::withMessages(['payments' => 'Overpayment is only allowed in cash (change is returned in cash).']);
            }

            $due = max(0, round($grand - $tendered, 2));
            if ($due > 0.001) {
                if (! $customerId) {
                    throw ValidationException::withMessages(['payments' => 'Payment short by ₹'.number_format($due, 2).'. Select a customer to sell on credit.']);
                }
            }
            $paid = round(min($tendered, $grand), 2);

            $sale = Sale::create([
                'invoice_no' => DocumentNumber::next('sales', 'invoice_no', 'invoice_prefix', 'INV'),
                'customer_id' => $customerId,
                'doctor_id' => $data['doctor_id'] ?? null,
                'user_id' => auth()->id(),
                'customer_name' => $data['customer_name'] ?? null,
                'customer_phone' => $data['customer_phone'] ?? null,
                'prescription_no' => $data['prescription_no'] ?? null,
                'gross_amount' => $gross,
                'discount_total' => $discount,
                'taxable_amount' => $taxable,
                'cgst_total' => round($tax / 2, 2),
                'sgst_total' => round($tax - round($tax / 2, 2), 2),
                'tax_total' => $tax,
                'round_off' => $roundOff,
                'grand_total' => $grand,
                'paid_amount' => $paid,
                'change_amount' => $change,
                'due_amount' => $due,
                'payment_status' => $due <= 0.001 ? 'paid' : ($paid > 0 ? 'partial' : 'unpaid'),
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($lines as $l) {
                $batch = $l['batch'];
                unset($l['batch'], $l['gross']);
                $sale->items()->create($l);
                InventoryService::move($batch, -$l['quantity'], 'sale', $sale, $sale->invoice_no);
            }

            // store payments net of change returned
            $changeLeft = $change;
            foreach ($payments as $p) {
                $amount = (float) $p['amount'];
                if ($p['method'] === 'cash' && $changeLeft > 0) {
                    $deduct = min($amount, $changeLeft);
                    $amount -= $deduct;
                    $changeLeft -= $deduct;
                }
                if ($p['method'] === 'credit') {
                    continue; // credit is tracked as due_amount
                }
                if ($amount > 0) {
                    $sale->payments()->create(['method' => $p['method'], 'amount' => round($amount, 2), 'reference' => $p['reference'] ?? null]);
                }
            }

            if ($customerId) {
                $customer = Customer::lockForUpdate()->find($customerId);
                $customer->credit_balance += $due;
                $customer->loyalty_points += (int) floor($grand / 100);
                $customer->save();
            }

            return $sale->load('items', 'payments', 'customer', 'doctor', 'user');
        });
    }

    /** @return array<int, array{0: Batch, 1: int}> */
    private function allocate(Product $product, int $qty, ?int $batchId): array
    {
        if ($batchId) {
            $batch = Batch::where('product_id', $product->id)->lockForUpdate()->findOrFail($batchId);
            if ($batch->is_expired) {
                throw ValidationException::withMessages(['items' => "Batch {$batch->batch_no} of {$product->name} is expired and cannot be sold."]);
            }
            if ($batch->quantity < $qty) {
                throw ValidationException::withMessages(['items' => "Only {$batch->quantity} left in batch {$batch->batch_no} of {$product->name}."]);
            }

            return [[$batch, $qty]];
        }

        $batches = Batch::where('product_id', $product->id)->sellable()->orderBy('expiry_date')->orderBy('id')->lockForUpdate()->get();
        $available = $batches->sum('quantity');
        if ($available < $qty) {
            throw ValidationException::withMessages(['items' => "Insufficient stock for {$product->name}: requested {$qty}, available {$available}."]);
        }

        $out = [];
        foreach ($batches as $batch) {
            if ($qty <= 0) {
                break;
            }
            $take = min($qty, $batch->quantity);
            $out[] = [$batch, $take];
            $qty -= $take;
        }

        return $out;
    }

    private function line(Product $product, Batch $batch, int $qty, float $unit, float $discPct): array
    {
        $gross = round($unit * $qty, 2);
        $discount = round($gross * $discPct / 100, 2);
        $net = round($gross - $discount, 2);
        $taxable = round($net / (1 + $product->gst_rate / 100), 2);

        return [
            'batch' => $batch,
            'gross' => $gross,
            'product_id' => $product->id,
            'batch_id' => $batch->id,
            'product_name' => $product->name,
            'batch_no' => $batch->batch_no,
            'expiry_date' => $batch->expiry_date,
            'hsn_code' => $product->hsn_code,
            'quantity' => $qty,
            'mrp' => $batch->mrp,
            'unit_price' => $unit,
            'discount_percent' => $discPct,
            'discount_amount' => $discount,
            'gst_rate' => $product->gst_rate,
            'taxable_amount' => $taxable,
            'tax_amount' => round($net - $taxable, 2),
            'line_total' => $net,
            'cost_price' => $batch->purchase_price,
        ];
    }
}
