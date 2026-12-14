<?php

namespace Database\Seeders;

use App\Models\Batch;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Doctor;
use App\Models\Manufacturer;
use App\Models\Product;
use App\Models\Sale;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\User;
use App\Services\PurchaseService;
use App\Services\SaleService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Demo data for a retail pharmacy. Product names are common Indian retail medicines used purely
 * as sample data; barcodes are generated (valid EAN-13 check digits, not real GS1 assignments).
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        mt_srand(42);

        // On a public server set ADMIN_PASSWORD so the demo logins are not "password".
        $pw = env('ADMIN_PASSWORD', 'password');
        $admin = User::create(['name' => 'Admin', 'email' => 'admin@medipos.test', 'password' => $pw, 'role' => 'admin', 'phone' => '9800000001']);
        User::create(['name' => 'Priya Sharma (Pharmacist)', 'email' => 'pharmacist@medipos.test', 'password' => $pw, 'role' => 'pharmacist']);
        User::create(['name' => 'Rahul Verma (Cashier)', 'email' => 'cashier@medipos.test', 'password' => $pw, 'role' => 'cashier']);
        Auth::setUser($admin);

        foreach ([
            'store_name' => 'MediPOS Pharmacy',
            'store_address' => 'Shop 12, Health Plaza, MG Road, Ahmedabad, Gujarat 380009',
            'store_phone' => '+91 98000 00001',
            'store_email' => 'care@medipos.test',
            'gstin' => '24ABCDE1234F1Z5',
            'drug_license_no' => 'GJ-AHD-20B-123456 / 21B-123457',
            'invoice_prefix' => 'INV', 'purchase_prefix' => 'PUR', 'return_prefix' => 'RET',
            'upi_id' => 'medipos@upi',
            'invoice_footer' => 'Goods once sold will be taken back only with bill within 7 days. Get well soon!',
            'expiry_alert_days' => '90',
            'batch_selection' => 'ask',       // ask | fefo — what to do when a scanned item has several batches
            'near_expiry_sale_days' => '30',  // warn at billing when a batch expires within this many days
            'currency' => '₹',
        ] as $k => $v) {
            Setting::create(['key' => $k, 'value' => $v]);
        }

        $cats = collect(['Tablets', 'Capsules', 'Syrups', 'Injections', 'Ointments & Creams', 'Drops', 'Surgicals', 'Healthcare & OTC', 'Baby Care', 'Devices'])
            ->mapWithKeys(fn ($c) => [$c => Category::create(['name' => $c])->id]);
        $mfrs = collect(['Micro Labs', 'GSK', 'Cipla', 'Sun Pharma', 'Alkem', 'Mankind', 'Abbott', 'Dr. Reddy\'s', 'Lupin', 'Torrent', 'Zydus', 'Glenmark', 'Himalaya', 'Dabur', 'Omron', 'Johnson & Johnson'])
            ->mapWithKeys(fn ($m) => [$m => Manufacturer::create(['name' => $m, 'country' => 'India'])->id]);

        $suppliers = collect([
            ['name' => 'Shree Krishna Pharma Distributors', 'contact_person' => 'Mahesh Patel', 'phone' => '9825011111', 'gstin' => '24AAACS1111A1Z1', 'drug_license_no' => 'GJ-WS-1111', 'address' => 'Relief Road, Ahmedabad'],
            ['name' => 'Apollo Medical Agencies', 'contact_person' => 'Suresh Iyer', 'phone' => '9825022222', 'gstin' => '24AAACA2222B1Z2', 'drug_license_no' => 'GJ-WS-2222', 'address' => 'Navrangpura, Ahmedabad'],
            ['name' => 'Gujarat Surgicals & Healthcare', 'contact_person' => 'Neha Shah', 'phone' => '9825033333', 'gstin' => '24AAACG3333C1Z3', 'drug_license_no' => 'GJ-WS-3333', 'address' => 'Maninagar, Ahmedabad'],
        ])->map(fn ($s) => Supplier::create($s));

        // name, generic, category, mfr, form, strength, pack, unit, hsn, gst, schedule, mrp, rack
        $catalog = [
            ['Dolo 650', 'Paracetamol 650mg', 'Tablets', 'Micro Labs', 'Tablet', '650 mg', '15 Tablets/Strip', 'Strip', '30049099', 12, 'OTC', 33.60, 'A1'],
            ['Crocin Advance', 'Paracetamol 500mg', 'Tablets', 'GSK', 'Tablet', '500 mg', '20 Tablets/Strip', 'Strip', '30049099', 12, 'OTC', 38.00, 'A1'],
            ['Calpol 500', 'Paracetamol 500mg', 'Tablets', 'GSK', 'Tablet', '500 mg', '15 Tablets/Strip', 'Strip', '30049099', 12, 'OTC', 18.50, 'A1'],
            ['Azithral 500', 'Azithromycin 500mg', 'Tablets', 'Alkem', 'Tablet', '500 mg', '5 Tablets/Strip', 'Strip', '30042019', 12, 'H', 119.50, 'B2'],
            ['Augmentin 625 Duo', 'Amoxicillin 500mg + Clavulanic Acid 125mg', 'Tablets', 'GSK', 'Tablet', '625 mg', '10 Tablets/Strip', 'Strip', '30041030', 12, 'H', 223.42, 'B2'],
            ['Pan 40', 'Pantoprazole 40mg', 'Tablets', 'Alkem', 'Tablet', '40 mg', '15 Tablets/Strip', 'Strip', '30049099', 12, 'H', 155.00, 'B3'],
            ['Pantocid DSR', 'Pantoprazole 40mg + Domperidone 30mg', 'Capsules', 'Sun Pharma', 'Capsule', '40/30 mg', '15 Capsules/Strip', 'Strip', '30049099', 12, 'H', 199.00, 'B3'],
            ['Omez 20', 'Omeprazole 20mg', 'Capsules', 'Dr. Reddy\'s', 'Capsule', '20 mg', '20 Capsules/Strip', 'Strip', '30049099', 12, 'H', 70.00, 'B3'],
            ['Glycomet GP 1', 'Glimepiride 1mg + Metformin 500mg', 'Tablets', 'Lupin', 'Tablet', '1/500 mg', '15 Tablets/Strip', 'Strip', '30049099', 12, 'H', 135.00, 'C1'],
            ['Telma 40', 'Telmisartan 40mg', 'Tablets', 'Glenmark', 'Tablet', '40 mg', '30 Tablets/Strip', 'Strip', '30049099', 12, 'H', 238.00, 'C1'],
            ['Amlokind 5', 'Amlodipine 5mg', 'Tablets', 'Mankind', 'Tablet', '5 mg', '30 Tablets/Strip', 'Strip', '30049099', 12, 'H', 49.00, 'C1'],
            ['Atorva 10', 'Atorvastatin 10mg', 'Tablets', 'Zydus', 'Tablet', '10 mg', '15 Tablets/Strip', 'Strip', '30049099', 12, 'H', 112.00, 'C2'],
            ['Thyronorm 50', 'Thyroxine Sodium 50mcg', 'Tablets', 'Abbott', 'Tablet', '50 mcg', '120 Tablets/Bottle', 'Bottle', '30043990', 12, 'H', 220.00, 'C2'],
            ['Montair LC', 'Montelukast 10mg + Levocetirizine 5mg', 'Tablets', 'Cipla', 'Tablet', '10/5 mg', '10 Tablets/Strip', 'Strip', '30049099', 12, 'H', 220.00, 'B1'],
            ['Allegra 120', 'Fexofenadine 120mg', 'Tablets', 'Sun Pharma', 'Tablet', '120 mg', '10 Tablets/Strip', 'Strip', '30049099', 12, 'H', 207.00, 'B1'],
            ['Cetzine 10', 'Cetirizine 10mg', 'Tablets', 'GSK', 'Tablet', '10 mg', '10 Tablets/Strip', 'Strip', '30049099', 12, 'OTC', 21.00, 'B1'],
            ['Alprax 0.25', 'Alprazolam 0.25mg', 'Tablets', 'Torrent', 'Tablet', '0.25 mg', '15 Tablets/Strip', 'Strip', '30049099', 12, 'H1', 39.00, 'X1'],
            ['Tramazac 50', 'Tramadol 50mg', 'Capsules', 'Zydus', 'Capsule', '50 mg', '10 Capsules/Strip', 'Strip', '30049099', 12, 'H1', 62.00, 'X1'],
            ['Becosules', 'Vitamin B-Complex with Vitamin C', 'Capsules', 'Abbott', 'Capsule', '-', '20 Capsules/Strip', 'Strip', '30045090', 12, 'OTC', 47.00, 'D1'],
            ['Shelcal 500', 'Calcium 500mg + Vitamin D3', 'Tablets', 'Torrent', 'Tablet', '500 mg', '15 Tablets/Strip', 'Strip', '30045090', 12, 'OTC', 125.00, 'D1'],
            ['Limcee 500', 'Vitamin C 500mg (Chewable)', 'Tablets', 'Abbott', 'Tablet', '500 mg', '15 Tablets/Strip', 'Strip', '30045090', 12, 'OTC', 25.00, 'D1'],
            ['Benadryl Cough Syrup', 'Diphenhydramine', 'Syrups', 'Johnson & Johnson', 'Syrup', '150 ml', '150 ml Bottle', 'Bottle', '30049099', 12, 'OTC', 135.00, 'E1'],
            ['Ascoril LS Syrup', 'Ambroxol + Levosalbutamol + Guaifenesin', 'Syrups', 'Glenmark', 'Syrup', '100 ml', '100 ml Bottle', 'Bottle', '30049099', 12, 'H', 118.00, 'E1'],
            ['Cremaffin Plus', 'Liquid Paraffin + Milk of Magnesia', 'Syrups', 'Abbott', 'Syrup', '225 ml', '225 ml Bottle', 'Bottle', '30049099', 12, 'OTC', 245.00, 'E2'],
            ['Digene Gel Mint', 'Antacid', 'Syrups', 'Abbott', 'Gel', '200 ml', '200 ml Bottle', 'Bottle', '30049099', 12, 'OTC', 159.00, 'E2'],
            ['Electral Powder', 'Oral Rehydration Salts (WHO)', 'Healthcare & OTC', 'Dr. Reddy\'s', 'Powder', '21.8 g', '1 Sachet', 'Sachet', '30049099', 12, 'OTC', 22.00, 'F1'],
            ['Volini Gel', 'Diclofenac + Methyl Salicylate + Menthol', 'Ointments & Creams', 'Sun Pharma', 'Gel', '30 g', '30 g Tube', 'Tube', '30049099', 12, 'OTC', 155.00, 'F2'],
            ['Betadine Ointment', 'Povidone Iodine 5%', 'Ointments & Creams', 'Mankind', 'Ointment', '20 g', '20 g Tube', 'Tube', '30049099', 12, 'OTC', 128.00, 'F2'],
            ['Candid B Cream', 'Clotrimazole + Beclomethasone', 'Ointments & Creams', 'Glenmark', 'Cream', '15 g', '15 g Tube', 'Tube', '30049099', 12, 'H', 112.00, 'F2'],
            ['Otrivin Nasal Drops', 'Xylometazoline 0.1%', 'Drops', 'GSK', 'Drops', '10 ml', '10 ml Bottle', 'Bottle', '30049099', 12, 'OTC', 115.00, 'F3'],
            ['Moxicip Eye Drops', 'Moxifloxacin 0.5%', 'Drops', 'Cipla', 'Drops', '5 ml', '5 ml Bottle', 'Bottle', '30042019', 12, 'H', 129.00, 'F3'],
            ['Insugen 30/70 Insulin', 'Human Insulin (30% Regular / 70% NPH)', 'Injections', 'Cipla', 'Injection', '40 IU/ml', '10 ml Vial', 'Vial', '30043110', 5, 'H', 178.00, 'FRIDGE'],
            ['Dettol Antiseptic Liquid', 'Chloroxylenol', 'Healthcare & OTC', 'Johnson & Johnson', 'Liquid', '250 ml', '250 ml Bottle', 'Bottle', '38089400', 18, 'OTC', 160.00, 'G1'],
            ['Liv 52 DS', 'Herbal Liver Tonic', 'Healthcare & OTC', 'Himalaya', 'Tablet', '-', '60 Tablets/Bottle', 'Bottle', '30039011', 12, 'OTC', 210.00, 'G1'],
            ['Chyawanprash 500g', 'Ayurvedic Immunity Booster', 'Healthcare & OTC', 'Dabur', 'Paste', '500 g', '500 g Jar', 'Jar', '30039011', 12, 'OTC', 240.00, 'G2'],
            ['Johnson\'s Baby Powder', 'Baby Talc', 'Baby Care', 'Johnson & Johnson', 'Powder', '200 g', '200 g Pack', 'Pack', '33049120', 18, 'OTC', 199.00, 'H1'],
            ['N95 Face Mask', 'Protective Respirator', 'Surgicals', 'Johnson & Johnson', 'Mask', '-', '1 Piece', 'Piece', '63079090', 5, 'OTC', 49.00, 'S1'],
            ['Surgical Gloves (Pair)', 'Latex Examination Gloves', 'Surgicals', 'Johnson & Johnson', 'Gloves', '7.0', '1 Pair', 'Pair', '40151100', 12, 'OTC', 25.00, 'S1'],
            ['Omron BP Monitor HEM-7120', 'Digital Blood Pressure Monitor', 'Devices', 'Omron', 'Device', '-', '1 Unit', 'Unit', '90189011', 12, 'OTC', 2290.00, 'S2'],
            ['Digital Thermometer', 'Clinical Digital Thermometer', 'Devices', 'Omron', 'Device', '-', '1 Unit', 'Unit', '90251990', 18, 'OTC', 250.00, 'S2'],
        ];

        $products = [];
        foreach ($catalog as $i => $c) {
            $products[] = Product::create([
                'name' => $c[0], 'generic_name' => $c[1], 'category_id' => $cats[$c[2]], 'manufacturer_id' => $mfrs[$c[3]],
                'dosage_form' => $c[4], 'strength' => $c[5], 'pack_size' => $c[6], 'unit' => $c[7], 'hsn_code' => $c[8],
                'gst_rate' => $c[9], 'schedule' => $c[10], 'requires_prescription' => in_array($c[10], ['H', 'H1', 'X']),
                'rack_location' => $c[12], 'reorder_level' => $c[13] ?? ($c[11] > 1000 ? 2 : 10),
                'barcode' => self::ean13('890'.str_pad((string) (1000000 + $i * 7919), 9, '0', STR_PAD_LEFT)),
                'sku' => 'MED'.str_pad((string) ($i + 1), 4, '0', STR_PAD_LEFT),
            ]);
        }

        // ---- Opening stock via purchases (2 purchase invoices, two batches for many items) ----
        $purchaseService = app(PurchaseService::class);
        foreach ([0, 1] as $round) {
            $items = [];
            foreach ($products as $i => $p) {
                $mrp = $catalog[$i][11];
                if ($round === 1 && $i % 3 !== 0) {
                    continue; // second batch only for every 3rd product
                }
                // round 0: older batch (some expire soon), round 1: fresh batch
                $months = $round === 0 ? [1, 5, 8, 14, 20][$i % 5] : 24; // e.g. Dolo 650: old stock expires next month, new stock in 2 years
                $qty = $mrp > 1000 ? 12 : ($round === 0 ? mt_rand(60, 150) : mt_rand(40, 120));
                if ($round === 0 && in_array($i, [9, 18, 29])) {
                    $qty = mt_rand(3, 6); // low stock items
                }
                $items[] = [
                    'product_id' => $p->id,
                    'batch_no' => strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $p->name), 0, 2)).($round ? 'B' : 'A').str_pad((string) mt_rand(1000, 9999), 4, '0'),
                    'mfg_date' => now()->subMonths(6 - $round * 4)->toDateString(),
                    'expiry_date' => now()->addMonths($months)->endOfMonth()->toDateString(),
                    'quantity' => $qty,
                    'free_quantity' => $qty >= 50 ? 5 : 0,
                    'purchase_price' => round($mrp / (1 + $p->gst_rate / 100) * 0.72, 2),
                    'mrp' => $mrp,
                    'selling_price' => $mrp,
                ];
            }
            $purchase = $purchaseService->create([
                'supplier_id' => $suppliers[$round]->id,
                'supplier_invoice_no' => 'SKD/'.(2400 + $round),
                'invoice_date' => now()->subDays(40 - $round * 25)->toDateString(),
                'paid_amount' => $round === 0 ? 999999 : 5000,
                'items' => $items,
            ]);
            $ts = $purchase->invoice_date->copy()->setTime(10, 0);
            $purchase->forceFill(['created_at' => $ts, 'updated_at' => $ts])->save();
            DB::table('stock_movements')->where('reference_type', \App\Models\Purchase::class)->where('reference_id', $purchase->id)->update(['created_at' => $ts]);
        }

        // An already-expired batch (to show expiry alerts & write-off)
        $expired = Batch::create([
            'product_id' => $products[22]->id, 'supplier_id' => $suppliers[2]->id, 'batch_no' => 'ASX0921',
            'expiry_date' => now()->subDays(12)->toDateString(), 'mrp' => 110, 'purchase_price' => 70, 'selling_price' => 110, 'quantity' => 6,
        ]);
        \App\Services\InventoryService::move($expired->setAttribute('quantity', 0), 6, 'adjustment', null, 'Opening stock');

        $customers = collect([
            ['Amit Desai', '9876500001'], ['Sneha Joshi', '9876500002'], ['Ramesh Kumar', '9876500003'],
            ['Fatima Shaikh', '9876500004'], ['Vikram Singh', '9876500005'], ['Kavita Mehta', '9876500006'],
        ])->map(fn ($c) => Customer::create(['name' => $c[0], 'phone' => $c[1], 'address' => 'Ahmedabad']));

        $doctors = collect([
            ['Dr. Anil Kapoor', 'GMC-45821', 'General Physician', 'Kapoor Clinic'],
            ['Dr. Meera Nair', 'GMC-51234', 'Paediatrician', 'Little Stars Hospital'],
            ['Dr. Sanjay Gupta', 'GMC-39876', 'Cardiologist', 'Heart Care Centre'],
        ])->map(fn ($d) => Doctor::create(['name' => $d[0], 'registration_no' => $d[1], 'specialization' => $d[2], 'clinic' => $d[3]]));

        // ---- 30 days of sales history -----------------------------------------
        $saleService = app(SaleService::class);
        $otc = collect($products)->filter(fn ($p) => ! in_array($p->schedule, ['H1', 'X']) && $p->gst_rate > 0)->values();
        for ($d = 29; $d >= 0; $d--) {
            $bills = mt_rand(3, 8);
            for ($b = 0; $b < $bills; $b++) {
                $pick = $otc->shuffle()->take(mt_rand(1, 4));
                $items = $pick->map(fn ($p) => ['product_id' => $p->id, 'quantity' => $p->unit === 'Unit' ? 1 : mt_rand(1, 2)])->values()->all();
                $withCustomer = mt_rand(0, 2) === 0;
                try {
                    $sale = DB::transaction(function () use ($saleService, $items, $withCustomer, $customers, $doctors) {
                        $method = ['cash', 'cash', 'upi', 'upi', 'card'][mt_rand(0, 4)];

                        $s = $saleService->create([
                            'customer_id' => $withCustomer ? $customers->random()->id : null,
                            'doctor_id' => mt_rand(0, 3) === 0 ? $doctors->random()->id : null,
                            'items' => $items,
                            'payments' => [['method' => 'cash', 'amount' => 100000]],
                        ]);
                        // normalise payment to the chosen method for nicer reports
                        $s->payments()->delete();
                        $s->payments()->create(['method' => $method, 'amount' => $s->grand_total, 'reference' => $method === 'cash' ? null : 'TXN'.mt_rand(100000, 999999)]);
                        $s->update(['change_amount' => 0]);

                        return $s;
                    });
                } catch (\Illuminate\Validation\ValidationException $e) {
                    continue; // e.g. ran out of stock for a random pick
                }
                $ts = now()->subDays($d)->setTime(mt_rand(9, 21), mt_rand(0, 59));
                if ($ts->isFuture()) {
                    $ts = now()->subMinutes(mt_rand(5, 300)); // today's bills: only in the past
                }
                Sale::whereKey($sale->id)->update(['created_at' => $ts, 'updated_at' => $ts]);
                DB::table('stock_movements')->where('reference_type', Sale::class)->where('reference_id', $sale->id)->update(['created_at' => $ts]);
            }
        }
    }

    public static function ean13(string $twelve): string
    {
        $sum = 0;
        foreach (str_split($twelve) as $i => $d) {
            $sum += (int) $d * ($i % 2 ? 3 : 1);
        }

        return $twelve.((10 - $sum % 10) % 10);
    }
}
