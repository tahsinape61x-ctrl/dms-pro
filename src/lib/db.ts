import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { INITIAL_CATALOG } from "@/lib/catalogSeed";

declare global {
  // eslint-disable-next-line no-var
  var __dmsDb: DatabaseSyncType | undefined;
}

function ensureColumn(db: DatabaseSyncType, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function initSchema(db: DatabaseSyncType) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      size TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      bundle_size INTEGER NOT NULL CHECK (bundle_size > 0),
      cost_price REAL NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      bundle_price REAL NOT NULL CHECK (bundle_price >= 0),
      mrp REAL NOT NULL DEFAULT 0,
      current_stock INTEGER NOT NULL DEFAULT 0,
      min_stock_alert INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sales_reps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      area_route TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
      current_balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS retailers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_name TEXT NOT NULL,
      owner TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      total_due REAL NOT NULL DEFAULT 0,
      credit_limit REAL NOT NULL DEFAULT 25000,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_challans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challan_no TEXT NOT NULL UNIQUE,
      sr_id INTEGER NOT NULL REFERENCES sales_reps(id) ON DELETE RESTRICT,
      issue_date TEXT NOT NULL,
      total_bundle_issued REAL NOT NULL DEFAULT 0,
      total_value REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued', 'Settled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS challan_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challan_id INTEGER NOT NULL REFERENCES daily_challans(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      bundles INTEGER NOT NULL DEFAULT 0,
      loose_pcs INTEGER NOT NULL DEFAULT 0,
      total_pcs INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      line_value REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_no TEXT NOT NULL UNIQUE,
      challan_id INTEGER REFERENCES daily_challans(id) ON DELETE SET NULL,
      shop_id INTEGER REFERENCES retailers(id) ON DELETE SET NULL,
      sr_id INTEGER NOT NULL REFERENCES sales_reps(id) ON DELETE RESTRICT,
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      total_bill REAL NOT NULL DEFAULT 0,
      cash_received REAL NOT NULL DEFAULT 0,
      due_amount REAL NOT NULL DEFAULT 0,
      date TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      bundles INTEGER NOT NULL DEFAULT 0,
      loose_pcs INTEGER NOT NULL DEFAULT 0,
      total_pcs INTEGER NOT NULL,
      unit_cost REAL NOT NULL DEFAULT 0,
      unit_price REAL NOT NULL,
      line_total REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS due_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_no TEXT NOT NULL UNIQUE,
      shop_id INTEGER NOT NULL REFERENCES retailers(id) ON DELETE CASCADE,
      sr_id INTEGER REFERENCES sales_reps(id) ON DELETE SET NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      note TEXT NOT NULL DEFAULT '',
      paid_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sr_settlements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challan_id INTEGER UNIQUE REFERENCES daily_challans(id) ON DELETE SET NULL,
      sr_id INTEGER NOT NULL REFERENCES sales_reps(id) ON DELETE RESTRICT,
      date TEXT NOT NULL,
      total_stock_value REAL NOT NULL,
      cash_deposited REAL NOT NULL DEFAULT 0,
      market_due REAL NOT NULL DEFAULT 0,
      return_value REAL NOT NULL DEFAULT 0,
      shortage REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settlement_returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      settlement_id INTEGER NOT NULL REFERENCES sr_settlements(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      bundles INTEGER NOT NULL DEFAULT 0,
      loose_pcs INTEGER NOT NULL DEFAULT 0,
      total_pcs INTEGER NOT NULL,
      return_value REAL NOT NULL
    );
  `);

  // Safe migrations for existing dms.sqlite files created before cost_price / unit_cost
  ensureColumn(db, "products", "cost_price", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "invoice_items", "unit_cost", "REAL NOT NULL DEFAULT 0");

  // Backfill default cost_price (~90% of unit_price) for existing products where cost_price = 0
  db.exec(`
    UPDATE products SET cost_price = ROUND(unit_price * 0.90, 2) WHERE cost_price = 0 AND unit_price > 0;
    UPDATE invoice_items
    SET unit_cost = COALESCE((SELECT cost_price FROM products WHERE products.id = invoice_items.product_id), 0)
    WHERE unit_cost = 0;
  `);
}

function seedIfEmpty(db: DatabaseSyncType) {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM products").get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  db.exec("BEGIN TRANSACTION");
  try {
    const insertSetting = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
    insertSetting.run("company_name", "Metro Trade Distribution");
    insertSetting.run("tagline", "Smart Wholesale & FMCG Supply Hub");
    insertSetting.run("phone", "+880 1711-004422");
    insertSetting.run("address", "Plot 14, Godown Road, Commercial Zone");
    insertSetting.run("currency", "৳");

    const insertProduct = db.prepare(`
      INSERT INTO products (name, size, category, bundle_size, cost_price, unit_price, bundle_price, mrp, current_stock, min_stock_alert)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of INITIAL_CATALOG) {
      const bundlePrice = Number((item.unit_price * item.bundle_size).toFixed(2));
      insertProduct.run(
        item.name,
        item.size,
        item.category,
        item.bundle_size,
        item.cost_price,
        item.unit_price,
        bundlePrice,
        item.mrp,
        item.current_stock,
        item.min_stock_alert
      );
    }

    const insertSr = db.prepare(`
      INSERT INTO sales_reps (name, phone, area_route, status, current_balance)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertSr.run("Tariqul Islam", "01712-345601", "Mirpur 1 - 10 Route", "Active", 0);
    insertSr.run("Mahmudul Hasan", "01819-456702", "Uttara & Tongi Market", "Active", 450);
    insertSr.run("Sajid Rahman", "01911-567803", "Dhanmondi & New Market", "Active", 0);
    insertSr.run("Kamrul Chowdhury", "01675-678904", "Jatrabari Wholesale", "Inactive", 0);

    const insertShop = db.prepare(`
      INSERT INTO retailers (shop_name, owner, phone, address, total_due, credit_limit)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertShop.run("Bismillah General Store", "Haji Abdul Karim", "01715-112233", "Mirpur 10, Block C", 8400, 25000);
    insertShop.run("Mayer Doa Super Shop", "Rofiqul Islam", "01812-334455", "Uttara Sector 7", 19200, 20000);
    insertShop.run("Bhai Bhai Enterprise", "Sohel Mia", "01914-556677", "Dhanmondi Road 15", 4200, 30000);
    insertShop.run("Al-Madina Mart", "Nasir Uddin", "01733-778899", "Mirpur 1 Bazar", 27500, 25000);
    insertShop.run("City Corner Traders", "Faruk Ahmed", "01688-990011", "Tongi Station Road", 0, 15000);

    const challanYest = db
      .prepare(
        "INSERT INTO daily_challans (challan_no, sr_id, issue_date, total_bundle_issued, total_value, status) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run("CH-YEST-001", 2, yesterday, 10, 7440, "Settled");
    const yestChallanId = Number(challanYest.lastInsertRowid);

    const insertChallanItem = db.prepare(
      "INSERT INTO challan_items (challan_id, product_id, bundles, loose_pcs, total_pcs, unit_price, line_value) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    insertChallanItem.run(yestChallanId, 1, 4, 0, 48, 100, 4800);
    insertChallanItem.run(yestChallanId, 7, 4, 0, 96, 18, 1728);
    insertChallanItem.run(yestChallanId, 21, 2, 0, 48, 19, 912);

    db.prepare(
      "INSERT INTO sr_settlements (challan_id, sr_id, date, total_stock_value, cash_deposited, market_due, return_value, shortage, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(yestChallanId, 2, yesterday, 7440, 5200, 1340, 450, 450, "450 shortage recorded on SR account");

    const challanToday = db
      .prepare(
        "INSERT INTO daily_challans (challan_no, sr_id, issue_date, total_bundle_issued, total_value, status) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(`CH-${today.replace(/-/g, "")}-001`, 1, today, 12, 9120, "Issued");
    const todayChallanId = Number(challanToday.lastInsertRowid);

    insertChallanItem.run(todayChallanId, 1, 4, 0, 48, 100, 4800);
    insertChallanItem.run(todayChallanId, 13, 2, 0, 48, 45, 2160);
    insertChallanItem.run(todayChallanId, 25, 4, 0, 96, 9, 864);
    insertChallanItem.run(todayChallanId, 28, 3, 0, 72, 18, 1296);

    const inv1 = db
      .prepare(
        "INSERT INTO invoices (invoice_no, challan_id, shop_id, sr_id, subtotal, discount, total_bill, cash_received, due_amount, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(`INV-${today.replace(/-/g, "")}-001`, todayChallanId, 1, 1, 4560, 60, 4500, 3500, 1000, `${today}T11:30:00`);

    const insertInvItem = db.prepare(
      "INSERT INTO invoice_items (invoice_id, product_id, bundles, loose_pcs, total_pcs, unit_cost, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    insertInvItem.run(Number(inv1.lastInsertRowid), 1, 2, 0, 24, 90, 100, 2400);
    insertInvItem.run(Number(inv1.lastInsertRowid), 13, 2, 0, 48, 41, 45, 2160);

    const inv2 = db
      .prepare(
        "INSERT INTO invoices (invoice_no, challan_id, shop_id, sr_id, subtotal, discount, total_bill, cash_received, due_amount, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(`INV-${today.replace(/-/g, "")}-002`, todayChallanId, 3, 1, 2160, 0, 2160, 1800, 360, `${today}T14:15:00`);
    insertInvItem.run(Number(inv2.lastInsertRowid), 25, 4, 0, 96, 8, 9, 864);
    insertInvItem.run(Number(inv2.lastInsertRowid), 28, 3, 0, 72, 16, 18, 1296);

    db.prepare(
      "INSERT INTO due_payments (receipt_no, shop_id, sr_id, amount, note, paid_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(`RCP-${today.replace(/-/g, "")}-001`, 2, 3, 3500, "Partial cash recovery on market visit", `${today}T12:40:00`);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function getDb(): DatabaseSyncType {
  if (globalThis.__dmsDb) return globalThis.__dmsDb;

  let DatabaseSyncCtor: typeof DatabaseSyncType;
  try {
    // Lazy-load node:sqlite so cloud deployments using Supabase never require local SQLite
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    DatabaseSyncCtor = require("node:sqlite").DatabaseSync;
  } catch {
    throw new Error(
      "Local SQLite is unavailable on this runtime. Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Environment Variables."
    );
  }

  const preferredDir = process.env.VERCEL
    ? path.join(os.tmpdir(), "dms-data")
    : path.join(process.cwd(), "data");
  let dataDir = preferredDir;
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  } catch {
    dataDir = path.join(os.tmpdir(), "dms-data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }
  const dbPath = path.join(dataDir, "dms.sqlite");
  const db = new DatabaseSyncCtor(dbPath);
  initSchema(db);
  seedIfEmpty(db);
  globalThis.__dmsDb = db;
  return db;
}

export function runInTransaction<T>(db: DatabaseSyncType, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback failure if already rolled back
    }
    throw error;
  }
}
