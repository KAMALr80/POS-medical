<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Sale extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        "gross_amount" => "float", "discount_total" => "float", "taxable_amount" => "float",
        "cgst_total" => "float", "sgst_total" => "float", "tax_total" => "float", "round_off" => "float",
        "grand_total" => "float", "paid_amount" => "float", "change_amount" => "float", "due_amount" => "float",
    ];

    public function items() { return $this->hasMany(SaleItem::class); }
    public function payments() { return $this->hasMany(Payment::class); }
    public function returns() { return $this->hasMany(SaleReturn::class); }
    public function customer() { return $this->belongsTo(Customer::class); }
    public function doctor() { return $this->belongsTo(Doctor::class); }
    public function user() { return $this->belongsTo(User::class); }
}
