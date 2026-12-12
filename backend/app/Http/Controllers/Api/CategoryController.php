<?php

namespace App\Http\Controllers\Api;

use App\Models\Category;
use Illuminate\Database\Eloquent\Model;

class CategoryController extends CrudController
{
    protected string $model = Category::class;

    protected function rules(?Model $r = null): array
    {
        return ['name' => 'required|string|max:100|unique:categories,name,'.($r?->id ?? 'NULL'), 'description' => 'nullable|string|max:255'];
    }
}
