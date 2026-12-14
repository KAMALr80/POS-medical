# MediPOS — Medical Store / Pharmacy POS

A complete point-of-sale system for a retail pharmacy (medical store), covering the whole flow:
**barcode scan → cart → batch & expiry (FEFO) → prescription check → GST → payment (cash / UPI QR / card / split / credit) → tax invoice & thermal receipt → returns → stock-in → reports**.

| Layer    | Tech |
|----------|------|
| Frontend | **Next.js 16 (App Router) + React 19 + TypeScript**, Tailwind CSS |
| Backend  | **Laravel 13** REST API, Sanctum token auth |
| Database | **MySQL** (8.x, or MariaDB 10.6+) |

> **हिंदी में:** यह एक पूरा मेडिकल स्टोर POS है — बारकोड स्कैनर (USB/कैमरा) से बिलिंग, बैच व एक्सपायरी वाली इन्वेंटरी,
> Schedule H/H1 दवाओं के लिए प्रिस्क्रिप्शन चेक, GST (CGST/SGST) बिल, कैश/UPI QR/कार्ड/स्प्लिट/उधार पेमेंट,
> A4 टैक्स इनवॉइस और 80mm थर्मल रसीद, रिटर्न, खरीद (स्टॉक-इन) और रिपोर्ट्स। नीचे "Quick start" से चलाएँ।

---

## Features

### Billing (POS screen)
- **Barcode scanning**
  - USB / Bluetooth scanners work out of the box (keyboard-wedge detection — scan anytime, no need to click a field).
  - **Camera scanning** (phone / tablet / webcam) for EAN-13, EAN-8, UPC, Code-128, Code-39, QR, DataMatrix.
  - Manual search by brand, **generic / salt name**, barcode or SKU with keyboard navigation.
- **Batch-accurate billing** — GS1 2D codes and MediPOS batch labels pick the exact batch; otherwise a batch picker (or automatic FEFO) — see *Same medicine, different expiry* below.
- **Expired batches can never be sold**; overselling is blocked server-side.
- **Prescription rules** — Schedule **H1 / X** drugs require a doctor or Rx number (enforced by the API); Schedule **H** shows a warning.
- Per-line and bill-level discount, live **GST back-calculation** from GST-inclusive MRP, CGST/SGST split, round-off.
- **Payments**: Cash (quick amounts + change), **UPI QR** (dynamic `upi://` QR with amount), Card, **Split payment**, **Credit (udhaar)** for registered customers.
- Hold / recall bills, keyboard shortcuts (**F2** search · **F4** camera · **F8** hold · **F9** pay · **Enter** new bill · **P** print).
- Walk-in customer capture (name + mobile → customer auto-created), loyalty points.

### Invoices
- **A4 GST tax invoice** — store GSTIN & drug licence, HSN, batch, expiry, MRP, discount, GST-rate summary table, amount in words (Indian numbering), payment details, pharmacist signature.
- **80 mm thermal receipt** for receipt printers. Reprint any time from Sales.

### Inventory
- Products with generic name, manufacturer, category, dosage form, strength, pack size, HSN, GST rate, drug schedule, rack location, reorder level.
- Batch-wise stock (batch no, mfg/expiry, purchase price, MRP, selling price).
- Auto-generated **EAN-13 barcodes** for products without one + **barcode label printing**.
- **Stock adjustment** (count correction, damaged, expired write-off) with a full **audit trail** of every stock movement.
- **Expiry manager** — expiring within 30/60/90/180 days and expired-in-stock, with write-off.
- Low-stock / out-of-stock filters.

### Purchases (stock-in)
- Enter supplier invoices line by line (scan to add), batch, expiry, qty + **free qty**, purchase rate, MRP, GST.
- Creates/tops-up batches, updates supplier payable.

### Returns
- Partial / full return against an invoice; refund by cash / UPI / card / credit adjustment; stock goes back to the original batch (unless expired).

### Reports & dashboard
- Dashboard: today / month sales, estimated margin, 14-day sales chart, payment-mode split, expiring & low-stock alerts, top sellers.
- Sales report (day-wise, by payment mode, by cashier, top products with margin) and **GST report** (rate-wise & HSN-wise) with CSV export.

### Roles
| Role | Access |
|------|--------|
| Cashier | POS billing, sales/invoices, customers, doctors |
| Pharmacist | + inventory, purchases, expiry, returns, suppliers, reports |
| Admin | everything + store settings & users |

---

## Same medicine, different expiry — how batches work

> **हिंदी में:** मान लीजिए Dolo 650 का पुराना stock **01/27** में expire होगा और नया stock **12/28** expiry का आया।
> दोनों का product barcode एक ही होता है, पर MediPOS में ये **दो अलग batch** रहते हैं — हर batch का अपना batch no., expiry, MRP और stock।
>
> 1. **Stock-in:** Purchase में हर लाइन पर batch no. + expiry डालें (2D code scan करें तो अपने-आप भर जाते हैं)। स्क्रीन पर पुराना stock भी दिखता है।
>    अगर वही batch no. अलग expiry के साथ डाला गया तो system रोक देता है (typing की गलती पकड़ने के लिए)।
> 2. **Billing:** scan करने पर अगर दवा के कई batch हैं तो popup पूछता है *"हाथ वाले पैक का batch कौन सा है?"* — पैक पर छपा batch/exp मिलाकर 1/2 दबाएँ।
>    सबसे पहले expire होने वाला batch ऊपर "Sell first (FEFO)" दिखता है।
>    - दवा के पैक पर **2D/QR (GS1 DataMatrix)** code हो तो scan करते ही सही batch अपने-आप चुन लिया जाता है — कोई popup नहीं।
>    - पुराने पैक पर 2D code न हो तो **batch label** print करके चिपकाएँ (Inventory → दवा → batch → Labels) — scan करते ही वही batch।
>    - Expired पैक scan हुआ तो बिक्री रोक दी जाती है। 30 दिन से कम expiry पर "Short expiry — tell customer" चेतावनी।
> 3. **किस expiry वाली दवा बिकी?** हर bill की हर लाइन पर batch और expiry save होते हैं और invoice पर छपते हैं।
>    Inventory → दवा → batch no. पर click करें → **Batch trace** पेज: कब, किस supplier से आया, किस invoice में, किस customer/doctor को कितना बिका।
>    Sales में exact batch no. से भी search कर सकते हैं (जैसे recall में)।

| Situation | What MediPOS does |
|---|---|
| New delivery of a medicine already in stock | Saved as a **new batch** with its own batch no., expiry, MRP and quantity. Purchase entry shows the batches already in stock. |
| Same batch no. typed with a different expiry | **Rejected** — one manufacturing batch has one expiry (catches typing mistakes). Same batch + same expiry tops up stock. |
| Supplier sends short-expiry stock (≤ 90 days) | Warning on the purchase line. |
| Scan a plain product barcode, several batches in stock | **Batch picker**: pharmacist matches the batch/expiry printed on the pack; earliest expiry is highlighted (FEFO). Keys 1–9, Enter = FEFO. Can be switched to automatic FEFO in Settings. |
| Scan a **GS1 2D code** (DataMatrix/QR on the pack: GTIN + batch + expiry + serial) | The exact batch is billed automatically. Works with USB 2D scanners (with or without GS separators) and the camera. |
| Scan a **MediPOS batch label** (`MPB000123`) | The exact batch is billed. Print labels per batch from the product page, the batch page or a purchase. |
| Scan an **expired pack** | Sale refused with a clear message. |
| Batch expires within N days (Settings, default 30) | "Short expiry — tell customer" warning in the bill. |
| Billing a newer batch while an older one is still in stock | Hint on the bill line to sell the older batch first if the pack matches. |
| "Which customers got batch X?" (recall / complaint) | **Batch trace** page: supplier & purchase, received / sold / returned / written-off, every invoice with customer, mobile and doctor. Sales list can be searched by exact batch no. |
| Invoice | Every line prints batch no. and expiry. |

---

## Quick start

> **Go live (Railway + Vercel):** see [DEPLOY.md](DEPLOY.md).

### Option A — Docker (MySQL + API + UI)
```bash
docker compose up --build
```
Open http://localhost:3000. The database is migrated and seeded with demo data on first run.

### Option B — Run locally
Requirements: PHP 8.3+, Composer, Node 20+, MySQL 8 (or MariaDB).

```bash
# 1. Database
mysql -u root -p -e "CREATE DATABASE pos_medical CHARACTER SET utf8mb4;
  CREATE USER 'pos'@'localhost' IDENTIFIED BY 'secret';
  GRANT ALL ON pos_medical.* TO 'pos'@'localhost';"

# 2. Backend (Laravel API) → http://localhost:8000/api
cd backend
composer install
cp .env.example .env          # DB_* already point to pos_medical / pos / secret
php artisan key:generate
php artisan migrate --seed    # creates tables + demo data
php artisan serve

# 3. Frontend (Next.js) → http://localhost:3000
cd ../frontend
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:8000/api
npm install
npm run dev
```

No PHP available? `database/pos_medical_demo.sql` is a ready MySQL dump of the seeded demo database (import it with phpMyAdmin or `mysql pos_medical < database/pos_medical_demo.sql`).

### Demo logins (password: `password`)
| Role | Email |
|------|-------|
| Admin | admin@medipos.test |
| Pharmacist | pharmacist@medipos.test |
| Cashier | cashier@medipos.test |

The demo data has 40 common medicines (barcodes are generated sample EAN-13 codes), multiple batches with different expiries (some near-expiry, one expired), suppliers, doctors, customers and ~30 days of sales history.

### Try the full flow
1. Log in as **Cashier** → you land on **POS Billing**.
2. Scan a product barcode (Inventory → product → barcode, or print labels) with a USB scanner / camera, or type `para`, `azith`, `insulin`.
3. Add *Alprax 0.25* (Schedule H1) → payment is blocked until a doctor or Rx number is entered.
4. **F9** → choose Cash / UPI QR / Card / Split / Credit → **Complete sale**.
5. Print the **receipt** or **A4 invoice**; open the sale as Pharmacist to **return** items.
6. **Purchases → New purchase** to add stock; watch it in **Inventory → Batches** and the stock-movement audit trail.

---

## Project structure

```
backend/                     Laravel API
  app/Services/
    SaleService.php          FEFO allocation, GST, payments, credit, stock-out
    PurchaseService.php      stock-in, batch create/top-up, supplier payable
    ReturnService.php        returns, refunds, restock
    InventoryService.php     every stock change + audit row
    DocumentNumber.php       INV-YYMM-00001 style numbering
  app/Http/Controllers/Api/  REST controllers
  app/Http/Middleware/EnsureRole.php
  database/migrations/       MySQL schema
  database/seeders/          demo pharmacy data
  routes/api.php
  tests/Feature/PosFlowTest.php
frontend/                    Next.js + React + TypeScript
  src/app/(app)/pos          POS billing screen
  src/app/invoice/[id]       A4 invoice & thermal receipt
  src/app/(app)/...          dashboard, sales, inventory, expiry, purchases, customers, suppliers, doctors, reports, settings
  src/hooks/useBarcodeWedge.ts   USB scanner detection
  src/components/CameraScanner.tsx
  src/lib/cart.ts            client-side FEFO + GST maths (mirrors the API)
database/pos_medical_demo.sql
docker-compose.yml
```

### Database tables
`users`, `settings`, `categories`, `manufacturers`, `suppliers`, `customers`, `doctors`, `products`, `batches`,
`purchases`, `purchase_items`, `sales`, `sale_items`, `payments`, `sale_returns`, `sale_return_items`, `stock_movements`.

### Main API endpoints (all under `/api`, Bearer token)
| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/login` | get token |
| GET | `/pos/lookup?code=` | scan (barcode, GS1 2D code or batch label) → product, sellable batches, `matched_batch_id` |
| GET | `/batches/{id}/trace` | batch traceability (purchase → invoices → customers) |
| GET | `/pos/search?q=` | search by name / salt / code |
| POST | `/sales` | create bill (items, payments, customer, doctor/Rx) |
| GET | `/sales/{id}/invoice` | invoice data incl. GST summary & amount in words |
| POST | `/sales/{id}/return` | return items |
| GET/POST | `/products`, `/batches`, `/batches/{id}/adjust` | inventory |
| GET/POST | `/purchases` | stock-in |
| GET | `/dashboard`, `/reports/sales`, `/reports/gst` | analytics |

## GST maths
MRP in India is GST-inclusive, so for each line:
```
net      = price × qty − discount
taxable  = net ÷ (1 + GST% / 100)
GST      = net − taxable      (split equally into CGST and SGST for intra-state sales)
```
The bill total is rounded to the nearest rupee and the difference is shown as round-off.

## Tests
```bash
cd backend && php artisan test
```
Covers FEFO allocation, GS1 2D-code / batch-label scanning (incl. missing GS separators), expired-pack refusal, same-batch-different-expiry rejection, batch trace, GST calculation, change, overselling and expired-batch blocking, Schedule H1 prescription rule, credit sales, returns, purchases with free quantity, and role permissions.
