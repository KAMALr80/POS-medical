<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\Customer;
use App\Models\Sale;
use App\Models\SaleReturn;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Customer return against an invoice: refunds and restocks (non-expired batches only). */
class ReturnService
{
    public function create(Sale $sale, array $data): SaleReturn
    {
        return DB::transaction(function () use ($sale, $data) {
            $sale = Sale::lockForUpdate()->with('items')->findOrFail($sale->id);

            $return = SaleReturn::create([
                'return_no' => DocumentNumber::next('sale_returns', 'return_no', 'return_prefix', 'RET'),
                'sale_id' => $sale->id,
                'user_id' => auth()->id(),
                'refund_amount' => 0,
                'refund_method' => $data['refund_method'] ?? 'cash',
                'reason' => $data['reason'] ?? null,
            ]);

            $total = 0;
            foreach ($data['items'] as $row) {
                $item = $sale->items->firstWhere('id', (int) $row['sale_item_id']);
                $qty = (int) $row['quantity'];
                if (! $item) {
                    throw ValidationException::withMessages(['items' => 'Item does not belong to this invoice.']);
                }
                if ($qty < 1) {
                    continue;
                }
                $returnable = $item->quantity - $item->returned_quantity;
                if ($qty > $returnable) {
                    throw ValidationException::withMessages(['items' => "Only {$returnable} of {$item->product_name} can be returned."]);
                }

                $amount = round($item->line_total / $item->quantity * $qty, 2);
                $return->items()->create(['sale_item_id' => $item->id, 'quantity' => $qty, 'amount' => $amount]);
                $item->increment('returned_quantity', $qty);
                $total += $amount;

                $batch = Batch::lockForUpdate()->find($item->batch_id);
                if ($batch && ! $batch->is_expired) {
                    InventoryService::move($batch, $qty, 'sale_return', $return, $return->return_no);
                }
            }

            if ($total <= 0) {
                throw ValidationException::withMessages(['items' => 'Select at least one item to return.']);
            }

            $return->update(['refund_amount' => round($total, 2)]);

            if ($return->refund_method === 'credit' && $sale->customer_id) {
                $c = Customer::lockForUpdate()->find($sale->customer_id);
                $c->credit_balance = max(0, $c->credit_balance - $total);
                $c->save();
            }

            $sale->refresh()->load('items');
            $allReturned = $sale->items->every(fn ($i) => $i->returned_quantity >= $i->quantity);
            $sale->update(['status' => $allReturned ? 'returned' : 'partially_returned']);

            return $return->load('items.saleItem');
        });
    }
}
