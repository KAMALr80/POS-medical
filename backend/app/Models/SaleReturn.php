<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaleReturn extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["refund_amount" => "float"];

    public function sale() { return $this->belongsTo(Sale::class); }
    public function items() { return $this->hasMany(SaleReturnItem::class); }
    public function user() { return $this->belongsTo(User::class); }
}
