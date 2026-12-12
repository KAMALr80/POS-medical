<?php

namespace App\Http\Controllers\Api;

use App\Models\Supplier;
use Illuminate\Database\Eloquent\Model;

class SupplierController extends CrudController
{
    protected string $model = Supplier::class;

    protected array $searchable = ['name', 'phone', 'gstin', 'contact_person'];

    protected function rules(?Model $r = null): array
    {
        return [
            'name' => 'required|string|max:150',
            'contact_person' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:20',
            'email' => 'nullable|email',
            'gstin' => 'nullable|string|max:20',
            'drug_license_no' => 'nullable|string|max:100',
            'address' => 'nullable|string',
        ];
    }
}
