<?php

namespace App\Http\Controllers\Api;

use App\Models\Manufacturer;
use Illuminate\Database\Eloquent\Model;

class ManufacturerController extends CrudController
{
    protected string $model = Manufacturer::class;

    protected function rules(?Model $r = null): array
    {
        return ['name' => 'required|string|max:150|unique:manufacturers,name,'.($r?->id ?? 'NULL'), 'country' => 'nullable|string|max:100'];
    }
}
