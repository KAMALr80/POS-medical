<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PurchaseItem extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["purchase_price" => "float", "mrp" => "float", "gst_rate" => "float", "tax_amount" => "float", "line_total" => "float", "expiry_date" => "date:Y-m-d"];

    public function purchase() { return $this->belongsTo(Purchase::class); }
    public function product() { return $this->belongsTo(Product::class); }
    public function batch() { return $this->belongsTo(Batch::class); }
}
