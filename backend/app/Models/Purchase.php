<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Purchase extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["subtotal" => "float", "tax_total" => "float", "discount" => "float", "grand_total" => "float", "paid_amount" => "float", "invoice_date" => "date:Y-m-d"];

    public function supplier() { return $this->belongsTo(Supplier::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function items() { return $this->hasMany(PurchaseItem::class); }
}
