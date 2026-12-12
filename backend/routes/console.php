<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('pos:wait-db {--timeout=90}', function () {
    $until = time() + (int) $this->option('timeout');
    while (true) {
        try {
            \Illuminate\Support\Facades\DB::connection()->getPdo();
            $this->info('Database is reachable.');

            return 0;
        } catch (\Throwable $e) {
            if (time() > $until) {
                $this->error('Database not reachable: '.$e->getMessage());

                return 1;
            }
            $this->line('Waiting for database...');
            sleep(2);
        }
    }
})->purpose('Wait until the database accepts connections');

Artisan::command('pos:seed-if-empty', function () {
    if (\App\Models\User::query()->exists()) {
        $this->info('Database already has data — skipping demo seed.');

        return 0;
    }
    $this->call('db:seed', ['--force' => true]);

    return 0;
})->purpose('Seed demo data only on a fresh database');
