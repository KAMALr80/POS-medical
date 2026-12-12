<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaleItem extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["mrp" => "float", "unit_price" => "float", "discount_percent" => "float", "discount_amount" => "float", "gst_rate" => "float", "taxable_amount" => "float", "tax_amount" => "float", "line_total" => "float", "cost_price" => "float", "expiry_date" => "date:Y-m-d"];

    public function sale() { return $this->belongsTo(Sale::class); }
    public function product() { return $this->belongsTo(Product::class); }
    public function batch() { return $this->belongsTo(Batch::class); }
}
