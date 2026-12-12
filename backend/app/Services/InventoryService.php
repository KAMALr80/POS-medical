<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\StockMovement;
use Illuminate\Database\Eloquent\Model;

class InventoryService
{
    /** Change a batch quantity and write an audit row in stock_movements. */
    public static function move(Batch $batch, int $qty, string $type, ?Model $reference = null, ?string $note = null): StockMovement
    {
        $batch->quantity += $qty;
        $batch->save();

        return StockMovement::create([
            'product_id' => $batch->product_id,
            'batch_id' => $batch->id,
            'user_id' => auth()->id(),
            'type' => $type,
            'quantity' => $qty,
            'balance_after' => $batch->quantity,
            'reference_type' => $reference ? $reference->getMorphClass() : null,
            'reference_id' => $reference?->getKey(),
            'note' => $note,
        ]);
    }
}
