<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Batch extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["mrp" => "float", "purchase_price" => "float", "selling_price" => "float", "quantity" => "integer", "expiry_date" => "date:Y-m-d", "mfg_date" => "date:Y-m-d"];

    protected $appends = ["is_expired", "days_to_expiry"];

    public function product() { return $this->belongsTo(Product::class); }
    public function supplier() { return $this->belongsTo(Supplier::class); }

    public function scopeSellable($q) { return $q->where("quantity", ">", 0)->whereDate("expiry_date", ">", now()->toDateString()); }

    public function getIsExpiredAttribute(): bool { return $this->expiry_date && $this->expiry_date->lte(now()->startOfDay()); }
    public function getDaysToExpiryAttribute(): ?int { return $this->expiry_date ? (int) now()->startOfDay()->diffInDays($this->expiry_date, false) : null; }
}
