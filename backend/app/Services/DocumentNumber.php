<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\DB;

/**
 * Generates sequential document numbers like INV-2612-00042 (prefix-YYMM-sequence).
 * Must be called inside a DB transaction so the lock holds until commit.
 */
class DocumentNumber
{
    public static function next(string $table, string $column, string $settingKey, string $defaultPrefix): string
    {
        $prefix = Setting::get($settingKey, $defaultPrefix).'-'.now()->format('ym').'-';

        $last = DB::table($table)
            ->where($column, 'like', $prefix.'%')
            ->lockForUpdate()
            ->orderByDesc($column)
            ->value($column);

        $seq = $last ? ((int) substr($last, strlen($prefix))) + 1 : 1;

        return $prefix.str_pad((string) $seq, 5, '0', STR_PAD_LEFT);
    }
}
