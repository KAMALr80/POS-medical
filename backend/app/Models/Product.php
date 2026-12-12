<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["gst_rate" => "float", "requires_prescription" => "boolean", "is_active" => "boolean", "reorder_level" => "integer"];

    public function category() { return $this->belongsTo(Category::class); }
    public function manufacturer() { return $this->belongsTo(Manufacturer::class); }
    public function batches() { return $this->hasMany(Batch::class); }
    public function sellableBatches() { return $this->hasMany(Batch::class)->sellable()->orderBy("expiry_date"); }

    private static function stockSql(): string
    {
        return "(select COALESCE(SUM(b.quantity),0) from batches b where b.product_id = products.id and b.expiry_date > ?)";
    }

    public function scopeLowStock($q) { return $q->whereRaw(self::stockSql()." <= products.reorder_level", [now()->toDateString()]); }
    public function scopeOutOfStock($q) { return $q->whereRaw(self::stockSql()." = 0", [now()->toDateString()]); }

    /** Adds total_stock (non-expired) and nearest_expiry columns. */
    public function scopeWithStock($q)
    {
        $today = now()->toDateString();
        return $q->addSelect([
            "total_stock" => Batch::selectRaw("COALESCE(SUM(quantity),0)")->whereColumn("product_id", "products.id")->whereDate("expiry_date", ">", $today),
            "expired_stock" => Batch::selectRaw("COALESCE(SUM(quantity),0)")->whereColumn("product_id", "products.id")->whereDate("expiry_date", "<=", $today),
            "nearest_expiry" => Batch::selectRaw("MIN(expiry_date)")->whereColumn("product_id", "products.id")->where("quantity", ">", 0)->whereDate("expiry_date", ">", $today),
            "current_mrp" => Batch::select("mrp")->whereColumn("product_id", "products.id")->where("quantity", ">", 0)->whereDate("expiry_date", ">", $today)->orderBy("expiry_date")->limit(1),
        ]);
    }
}
