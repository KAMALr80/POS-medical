<?php

namespace App\Http\Controllers\Api;

use App\Models\Doctor;
use Illuminate\Database\Eloquent\Model;

class DoctorController extends CrudController
{
    protected string $model = Doctor::class;

    protected array $searchable = ['name', 'registration_no', 'phone', 'clinic'];

    protected function rules(?Model $r = null): array
    {
        return [
            'name' => 'required|string|max:150',
            'registration_no' => 'nullable|string|max:50',
            'specialization' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:20',
            'clinic' => 'nullable|string|max:150',
        ];
    }
}
