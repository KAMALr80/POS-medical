<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public const KEYS = [
        'store_name', 'store_address', 'store_phone', 'store_email', 'gstin', 'drug_license_no',
        'invoice_prefix', 'purchase_prefix', 'return_prefix', 'upi_id', 'invoice_footer', 'expiry_alert_days', 'currency',
        'batch_selection', 'near_expiry_sale_days',
    ];

    public function index()
    {
        return Setting::allAsArray();
    }

    public function update(Request $request)
    {
        foreach ($request->only(self::KEYS) as $key => $value) {
            Setting::updateOrCreate(['key' => $key], ['value' => $value]);
        }

        return Setting::allAsArray();
    }
}
