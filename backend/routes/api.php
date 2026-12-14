<?php

use App\Http\Controllers\Api;
use Illuminate\Support\Facades\Route;

Route::post('/login', [Api\AuthController::class, 'login'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [Api\AuthController::class, 'me']);
    Route::post('/logout', [Api\AuthController::class, 'logout']);

    Route::get('/dashboard', Api\DashboardController::class);
    Route::get('/settings', [Api\SettingController::class, 'index']);

    // ---- POS / billing (all roles) -------------------------------------------
    Route::get('/pos/search', [Api\ProductController::class, 'posSearch']);
    Route::get('/pos/lookup', [Api\ProductController::class, 'lookup']);           // ?code= (GS1 codes)
    Route::get('/pos/lookup/{code}', [Api\ProductController::class, 'lookup'])->where('code', '.*');
    Route::get('/sales', [Api\SaleController::class, 'index']);
    Route::post('/sales', [Api\SaleController::class, 'store']);
    Route::get('/sales/{sale}', [Api\SaleController::class, 'show']);
    Route::get('/sales/{sale}/invoice', [Api\SaleController::class, 'invoice']);

    Route::apiResource('customers', Api\CustomerController::class)->except('destroy');
    Route::post('/customers/{customer}/receive-payment', [Api\CustomerController::class, 'receivePayment']);
    Route::apiResource('doctors', Api\DoctorController::class)->except('destroy');

    Route::get('/products', [Api\ProductController::class, 'index']);
    Route::get('/products/{product}', [Api\ProductController::class, 'show']);
    Route::get('/categories', [Api\CategoryController::class, 'index']);
    Route::get('/manufacturers', [Api\ManufacturerController::class, 'index']);

    // ---- Pharmacist + admin: inventory, purchases, returns, reports -----------
    Route::middleware('role:admin,pharmacist')->group(function () {
        Route::post('/sales/{sale}/return', [Api\SaleController::class, 'return']);

        Route::post('/products', [Api\ProductController::class, 'store']);
        Route::put('/products/{product}', [Api\ProductController::class, 'update']);
        Route::delete('/products/{product}', [Api\ProductController::class, 'destroy']);
        Route::apiResource('categories', Api\CategoryController::class)->except('index');
        Route::apiResource('manufacturers', Api\ManufacturerController::class)->except('index');
        Route::apiResource('suppliers', Api\SupplierController::class);

        Route::get('/batches', [Api\BatchController::class, 'index']);
        Route::get('/batches/{batch}/trace', [Api\BatchController::class, 'trace']);
        Route::get('/batches/{batch}/label', [Api\BatchController::class, 'label']);
        Route::put('/batches/{batch}', [Api\BatchController::class, 'update']);
        Route::post('/batches/{batch}/adjust', [Api\BatchController::class, 'adjust']);
        Route::get('/stock-movements', [Api\BatchController::class, 'movements']);

        Route::apiResource('purchases', Api\PurchaseController::class)->only('index', 'store', 'show');

        Route::get('/reports/sales', [Api\ReportController::class, 'sales']);
        Route::get('/reports/gst', [Api\ReportController::class, 'gst']);
    });

    // ---- Admin only -------------------------------------------------------------
    Route::middleware('role:admin')->group(function () {
        Route::put('/settings', [Api\SettingController::class, 'update']);
        Route::apiResource('users', Api\UserController::class)->only('index', 'store', 'update');
        Route::delete('/customers/{customer}', [Api\CustomerController::class, 'destroy']);
        Route::delete('/doctors/{doctor}', [Api\DoctorController::class, 'destroy']);
    });
});
