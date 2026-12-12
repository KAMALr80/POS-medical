<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $guarded = ['id'];

    public static function allAsArray(): array
    {
        return static::query()->pluck("value", "key")->all();
    }

    public static function get(string $key, $default = null)
    {
        return static::query()->where("key", $key)->value("value") ?? $default;
    }
}
