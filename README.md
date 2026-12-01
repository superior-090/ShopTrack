LIVE DEMO LINK : https://shop-track-srm.vercel.app/

---

# 🛒 ShopTrack
### Inventory, Barcode Billing (POS) & Credit Ledger System for Indian Retailers

ShopTrack is a production-quality, multi-tenant inventory management, high-speed barcode point-of-sale (POS), and customer Khata credit-ledger system purpose-built for Indian Kirana and retail store owners.

---

## ⚡ Tech Stack

- **Frontend**: React 18 (Vite), React Router v7, Tailwind CSS, Recharts, Axios, TanStack React Query, Lucide Icons, `@zxing/browser` & `html5-qrcode` for camera scanning, `idb` (IndexedDB) for offline billing.
- **Backend**: Node.js, Express, Prisma ORM, MySQL 8, JWT (access token in memory/header + refresh token in `httpOnly` cookie), bcryptjs, Zod, node-cron.
- **Database**: MySQL 8.0 with InnoDB ACID transactions, guarded atomic inventory updates, and decimal financial precision.

---

## 📂 Project Architecture

```
Web Tech project/
├── package.json              # Monorepo workspace commands
├── docker-compose.yml        # Multi-container orchestration (MySQL, Server, Client)
├── README.md                 # Setup, architecture & API guide
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── .env
│   ├── prisma/
│   │   ├── schema.prisma     # MySQL schema with multi-tenancy & indexes
│   │   └── seed.ts           # Database reset & initialization script
│   └── src/
│       ├── config/           # Environment & Prisma client
│       ├── utils/            # Money precision (Decimal.js), E.164 phone, JWT token
│       ├── middleware/       # Auth (shop-scoped), Error handler, Rate limiting, Zod validator
│       ├── services/         # Pure business logic (Auth, Item, Sale, Stock, Customer, Forecast, WhatsApp, Report)
│       ├── controllers/      # REST API route handlers
│       ├── routes/           # Versioned /api/v1 routes
│       ├── cron/             # Scheduled inventory alerts
│       ├── tests/            # Vitest unit test suite (profit, avg cost, forecasting)
│       ├── app.ts            # Express application setup
│       └── index.ts          # Server bootstrap
└── client/
    ├── package.json
    ├── vite.config.ts        # Vite config with backend proxy
    ├── tailwind.config.js    # Curated Indian retail color palette
    ├── index.html
    └── src/
        ├── api/              # Typed Axios API clients
        ├── context/          # AuthContext & OfflineContext (IndexedDB queue)
        ├── hooks/            # useScannerFocus (continuous hardware barcode gun focus), useBeepSound
        ├── components/       # Layout, Navbar, Sidebar, BarcodeScannerModal, QuickAddItemModal, InvoiceReceiptModal, AdjustStockModal, BarcodePrintModal
        ├── pages/            # Billing (POS), Dashboard, Inventory, Inward Stock, Khata Ledger, Customer Ledger, What to Buy, Reports, Settings, Login, Register
        └── utils/            # Currency (INR) and date formatters, IndexedDB storage
```

---

## 🗄️ MySQL Database Schema (Prisma)

- **`shops`**: `id`, `name`, `phone`, `address`, `allow_negative_stock`, `days_until_next_restock`, `safety_buffer_pct`, `whatsapp_template`, `created_at`, `updated_at`.
- **`users`**: `id`, `shop_id`, `name`, `email`, `password_hash`, `role` (`OWNER` | `STAFF`), `created_at`, `updated_at`.
- **`items`**: `id`, `shop_id`, `barcode` (nullable), `internal_code` (unique per shop, e.g. `ITM-0001`), `name`, `unit`, `purchase_rate` (DECIMAL 12,2 current weighted avg cost), `selling_rate`, `stock_qty`, `reorder_level`, `is_active`.
  - Unique constraint: `(shop_id, barcode)`
  - Unique constraint: `(shop_id, internal_code)`
  - Indexes: `(shop_id, barcode)`, `(shop_id, name)`
- **`stock_purchases`**: `id`, `shop_id`, `item_id`, `qty`, `purchase_rate`, `supplier_name`, `notes`, `purchased_at`.
- **`stock_adjustments`**: `id`, `shop_id`, `item_id`, `previous_qty`, `new_qty`, `change_qty`, `reason`, `adjusted_by`, `created_at`.
- **`customers`**: `id`, `shop_id`, `name`, `whatsapp_number` (E.164 format, e.g. `+919822012345`), `created_at`.
- **`sales`**: `id`, `shop_id`, `invoice_no` (`INV-00001`), `customer_id` (nullable), `total_amount`, `total_profit`, `amount_paid`, `payment_type` (`CASH` | `UPI` | `CREDIT` | `PARTIAL`), `idempotency_key` (unique per shop), `sold_at`, `created_by`.
- **`sale_items`**: `id`, `sale_id`, `item_id`, `qty`, `selling_rate`, `cost_rate_at_sale`, `profit`.
- **`payments`**: `id`, `shop_id`, `customer_id`, `amount`, `method`, `paid_at`, `note`.

---

## 💼 Core Business Rules Implemented

1. **Weighted Average Costing**:
   $$NewAvg = \frac{(OldQty \times OldAvg) + (NewQty \times NewRate)}{OldQty + NewQty}$$
   Historical sales retain `cost_rate_at_sale` locked on each sale line item so past profits never distort.
2. **Profit Calculation**:
   $$LineProfit = (SellingRate - CostRateAtSale) \times Qty$$
   $$SaleProfit = \sum LineProfit$$
3. **Guarded Concurrency & Transactions**:
   Every sale and inward stock purchase executes inside an isolated database transaction. Stock decrement uses guarded queries (`stock_qty >= qty`) to prevent race conditions from creating negative stock.
4. **Items Without Barcode**:
   Auto-generates sequential `internal_code` (e.g. `ITM-0001`). Searchable by name or code on the POS. Supports 1-click price tag and barcode printing.
5. **Unknown Barcode Handling**:
   Scanning an unregistered barcode immediately triggers a lightweight "Add New Item" modal with the scanned barcode pre-filled.
6. **Khata Credit Ledger & WhatsApp Reminders**:
   Customer pending balance:
   $$PendingBalance = \sum(CreditPortionOfSales) - \sum(Payments)$$
   1-click click-to-chat reminder links (`https://wa.me/<number>?text=<encoded_msg>`) with customizable templates in shop settings.
7. **Demand Forecasting & Reorder (No ML)**:
   - 30-day average daily sales + 7-day weighted average (giving recent 7 days 2x weight).
   - Velocity categories: `FAST_MOVING`, `NORMAL`, `SLOW_MOVING`, `DEAD_STOCK` (0 sales in 30+ days).
   - Reorder formula:
     $$SuggestedQty = \max(0, \lceil AvgDailySales \times LeadDays + SafetyBuffer - CurrentStock \rceil)$$
   - WhatsApp-ready purchase order formatting to send directly to suppliers.
8. **Offline Billing with IndexedDB**:
   When offline, sales are queued in IndexedDB with client-side UUID idempotency keys. Once connection is restored, background sync automatically flushes pending bills.

---

## 🚀 Quickstart Guide

### 1. Prerequisites
- Node.js v18+ and npm v9+
- MySQL 8.0 running locally on port 3306 (or via Docker)

### 2. Configure Environment Files
**Server (`server/.env`)**:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="mysql://root:1234@localhost:3306/shoptrack_db"
JWT_ACCESS_SECRET="shoptrack_super_secret_jwt_access_token_key_2026_xyz"
JWT_REFRESH_SECRET="shoptrack_super_secret_jwt_refresh_token_key_2026_abc"
CORS_ORIGIN="http://localhost:5173"
```

### 3. Setup Database Schema
```bash
# Push Prisma schema to MySQL
cd server
npm run prisma:push
```

### 4. Run Automated Unit Tests
```bash
cd server
npm test
```

### 5. Launch Application
In terminal 1 (Backend API):
```bash
cd server
npm run dev
```

In terminal 2 (Frontend Client):
```bash
cd client
npm run dev
```

Open your browser at **`http://localhost:5173`**.

---

## 🏪 Getting Started & Shop Registration

When starting fresh:
1. Open **`http://localhost:5173`** and click **"Register new shop"** (or visit `/register`) and get verified by Google Auth.
2. Fill in your shop details (Shop name, WhatsApp contact, address) and owner credentials.
3. Start billing immediately or add inventory via barcode scanner or manual entry!

---

## 🐳 Docker Deployment
```bash
docker-compose up --build -d
```
Accessible at:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1`
- MySQL: `localhost:3306`
