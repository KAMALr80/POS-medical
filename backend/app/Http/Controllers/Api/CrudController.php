<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** Simple REST controller for master tables (suppliers, customers, doctors...). */
abstract class CrudController extends Controller
{
    /** @var class-string<Model> */
    protected string $model;

    /** @var string[] columns searched by ?search= */
    protected array $searchable = ['name'];

    protected string $orderBy = 'name';

    abstract protected function rules(?Model $record = null): array;

    public function index(Request $request)
    {
        $q = $this->model::query();
        if ($s = $request->query('search')) {
            $q->where(function ($w) use ($s) {
                foreach ($this->searchable as $col) {
                    $w->orWhere($col, 'like', "%{$s}%");
                }
            });
        }
        $q->orderBy($this->orderBy);

        return $request->boolean('all') ? $q->limit(1000)->get() : $q->paginate((int) $request->query('per_page', 20));
    }

    public function store(Request $request)
    {
        return response()->json($this->model::create($request->validate($this->rules())), 201);
    }

    public function show(string $id)
    {
        return $this->model::findOrFail($id);
    }

    public function update(Request $request, string $id)
    {
        $record = $this->model::findOrFail($id);
        $record->update($request->validate($this->rules($record)));

        return $record;
    }

    public function destroy(string $id)
    {
        $record = $this->model::findOrFail($id);
        try {
            $record->delete();
        } catch (\Illuminate\Database\QueryException $e) {
            return response()->json(['message' => 'This record is used in transactions and cannot be deleted.'], 422);
        }

        return response()->noContent();
    }
}
