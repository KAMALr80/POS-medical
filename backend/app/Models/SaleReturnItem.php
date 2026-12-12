<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaleReturnItem extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["amount" => "float"];

    public function saleItem() { return $this->belongsTo(SaleItem::class); }
}
