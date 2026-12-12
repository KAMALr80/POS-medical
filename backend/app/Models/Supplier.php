<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Supplier extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["outstanding" => "float"];

    public function purchases() { return $this->hasMany(Purchase::class); }
}
