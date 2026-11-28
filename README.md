# Distribution Business Management System (DMS Pro)

A full-stack **Distribution ERP** built with **Next.js (App Router)**, **React**, **Tailwind CSS**, **PWA support**, and **built-in SQLite (`node:sqlite`)** — plus a production-ready **Supabase / PostgreSQL schema** in `supabase/schema.sql`.

## Core Modules

1. **Products & Godown Stock (`/products`)**
   - Pack sizes, categories, bundle sizes (pcs per bundle), unit price, bundle price, and MRP.
   - Live godown stock displayed in both Bundles + Loose Pcs and total pieces, with low-stock alerts and quick Stock-In.
2. **SR Management & Morning Challan (`/srs`)**
   - SR profiles, market routes, active/inactive status, and accumulated shortage liability tracking.
   - Issue Morning Stock Challans (`8:00–9:00 AM`) that atomically deduct godown inventory and generate printable challan sheets.
3. **Smart Bundle Calculator & Digital Memo (`/calculator`)**
   - Bi-directional Bundle ↔ Piece converter.
   - Multi-item POS memo generator with net discounts, credit limit warnings, printable receipts, and copyable SMS summaries.
4. **Retailer Due Ledger (`/retailers`)**
   - Shop-wise credit utilization bars, credit limit alerts, full invoice/payment history, and cash due collection receipts.
5. **Daily Evening Settlement & Financial Reports (`/settlement`, `/reports`)**
   - Automated balancing formula: `Morning Stock Value = Cash Deposited + New Market Due + Returned Unsold Goods`.
   - Automatic shortage detection in red + SR liability update, and unsold stock restoration back into godown inventory.
   - Monthly Financial Statement with one-click PDF Print and CSV Export.

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The SQLite database (`data/dms.sqlite`) is automatically initialized and seeded on first run.
