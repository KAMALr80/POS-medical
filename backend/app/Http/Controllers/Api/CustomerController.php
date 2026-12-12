<?php

namespace App\Http\Controllers\Api;

use App\Models\Customer;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class CustomerController extends CrudController
{
    protected string $model = Customer::class;

    protected array $searchable = ['name', 'phone', 'email'];

    protected function rules(?Model $r = null): array
    {
        return [
            'name' => 'required|string|max:150',
            'phone' => 'nullable|string|max:20|unique:customers,phone,'.($r?->id ?? 'NULL'),
            'email' => 'nullable|email',
            'gstin' => 'nullable|string|max:20',
            'address' => 'nullable|string',
            'dob' => 'nullable|date',
        ];
    }

    public function show(string $id)
    {
        $c = Customer::findOrFail($id);
        $c->setAttribute('recent_sales', $c->sales()->latest()->limit(20)->get(['id', 'invoice_no', 'grand_total', 'due_amount', 'payment_status', 'status', 'created_at']));
        $c->setAttribute('total_spent', (float) $c->sales()->sum('grand_total'));

        return $c;
    }

    /** Receive payment against a customer's credit (udhaar) balance. */
    public function receivePayment(Request $request, Customer $customer)
    {
        $data = $request->validate(['amount' => 'required|numeric|min:1|max:'.$customer->credit_balance]);
        $customer->decrement('credit_balance', $data['amount']);

        return $customer->fresh();
    }
}
