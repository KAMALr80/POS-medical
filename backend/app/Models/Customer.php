<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    protected $guarded = ['id'];

    protected $casts = ["credit_balance" => "float", "dob" => "date:Y-m-d"];

    public function sales() { return $this->hasMany(Sale::class); }
}
