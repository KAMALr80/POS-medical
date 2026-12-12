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
- **FEFO batch allocation** — the earliest-expiring batch is sold first; quantity automatically spills into the next batch. Cashier can switch batch per line.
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
| GET | `/pos/lookup/{barcode}` | scan → product + sellable batches (FEFO) |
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
Covers FEFO allocation, GST calculation, change, overselling and expired-batch blocking, Schedule H1 prescription rule, credit sales, returns, purchases with free quantity, and role permissions.
