-- Distribution Business Management System (DMS Pro) - Supabase / PostgreSQL Schema
-- Run this entire file in Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  size TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  bundle_size INTEGER NOT NULL CHECK (bundle_size > 0),
  cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  bundle_price NUMERIC(12, 2) NOT NULL CHECK (bundle_price >= 0),
  mrp NUMERIC(12, 2) NOT NULL DEFAULT 0,
  current_stock INTEGER NOT NULL DEFAULT 0,
  min_stock_alert INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sales_reps (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  area_route TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  current_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS retailers (
  id BIGSERIAL PRIMARY KEY,
  shop_name TEXT NOT NULL,
  owner TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  total_due NUMERIC(12, 2) NOT NULL DEFAULT 0,
  credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 25000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_challans (
  id BIGSERIAL PRIMARY KEY,
  challan_no TEXT NOT NULL UNIQUE,
  sr_id BIGINT NOT NULL REFERENCES sales_reps(id) ON DELETE RESTRICT,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_bundle_issued NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued', 'Settled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS challan_items (
  id BIGSERIAL PRIMARY KEY,
  challan_id BIGINT NOT NULL REFERENCES daily_challans(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  bundles INTEGER NOT NULL DEFAULT 0,
  loose_pcs INTEGER NOT NULL DEFAULT 0,
  total_pcs INTEGER NOT NULL,
  unit_price NUMERIC(12, 2) NOT NULL,
  line_value NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
  id BIGSERIAL PRIMARY KEY,
  invoice_no TEXT NOT NULL UNIQUE,
  challan_id BIGINT REFERENCES daily_challans(id) ON DELETE SET NULL,
  shop_id BIGINT REFERENCES retailers(id) ON DELETE SET NULL,
  sr_id BIGINT NOT NULL REFERENCES sales_reps(id) ON DELETE RESTRICT,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_bill NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cash_received NUMERIC(12, 2) NOT NULL DEFAULT 0,
  due_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id BIGSERIAL PRIMARY KEY,
  invoice_id BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  bundles INTEGER NOT NULL DEFAULT 0,
  loose_pcs INTEGER NOT NULL DEFAULT 0,
  total_pcs INTEGER NOT NULL,
  unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  unit_price NUMERIC(12, 2) NOT NULL,
  line_total NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS due_payments (
  id BIGSERIAL PRIMARY KEY,
  receipt_no TEXT NOT NULL UNIQUE,
  shop_id BIGINT NOT NULL REFERENCES retailers(id) ON DELETE CASCADE,
  sr_id BIGINT REFERENCES sales_reps(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  note TEXT NOT NULL DEFAULT '',
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sr_settlements (
  id BIGSERIAL PRIMARY KEY,
  challan_id BIGINT UNIQUE REFERENCES daily_challans(id) ON DELETE SET NULL,
  sr_id BIGINT NOT NULL REFERENCES sales_reps(id) ON DELETE RESTRICT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_stock_value NUMERIC(12, 2) NOT NULL,
  cash_deposited NUMERIC(12, 2) NOT NULL DEFAULT 0,
  market_due NUMERIC(12, 2) NOT NULL DEFAULT 0,
  return_value NUMERIC(12, 2) NOT NULL DEFAULT 0,
  shortage NUMERIC(12, 2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settlement_returns (
  id BIGSERIAL PRIMARY KEY,
  settlement_id BIGINT NOT NULL REFERENCES sr_settlements(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  bundles INTEGER NOT NULL DEFAULT 0,
  loose_pcs INTEGER NOT NULL DEFAULT 0,
  total_pcs INTEGER NOT NULL,
  return_value NUMERIC(12, 2) NOT NULL
);

-- Default business settings
INSERT INTO settings (key, value) VALUES
  ('company_name', 'Metro Trade Distribution'),
  ('tagline', 'Smart Wholesale & FMCG Supply Hub'),
  ('phone', '+880 1711-004422'),
  ('address', 'Plot 14, Godown Road, Commercial Zone'),
  ('currency', '৳')
ON CONFLICT (key) DO NOTHING;

-- Sample starter seed (only inserts if products table is empty)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM products LIMIT 1) THEN
    INSERT INTO products (name, size, category, bundle_size, cost_price, unit_price, bundle_price, mrp, current_stock, min_stock_alert) VALUES
      ('Kheer Malai Family', 'Family Pack', 'Biscuits & Cookies', 12, 90, 100, 1200, 115, 120, 36),
      ('Horlicks Family Red', 'Family Pack', 'Biscuits & Cookies', 12, 95, 105, 1260, 120, 120, 36),
      ('Brown Cookie Family', 'Family Pack', 'Biscuits & Cookies', 12, 85, 95, 1140, 110, 120, 36),
      ('Romancio Box', 'Box', 'Biscuits & Cookies', 12, 110, 125, 1500, 140, 96, 24),
      ('Royal Marie Family', 'Family Pack', 'Biscuits & Cookies', 12, 80, 90, 1080, 105, 120, 36),
      ('Sugar Bite Family', 'Family Pack', 'Biscuits & Cookies', 12, 78, 88, 1056, 100, 120, 36),
      ('Mi. Cookie Mini', 'Mini Pack', 'Biscuits & Cookies', 24, 16, 18, 432, 20, 240, 72),
      ('Mi. Energy Mini', 'Mini Pack', 'Biscuits & Cookies', 24, 16, 18, 432, 20, 240, 72),
      ('Kheermalai Mini', 'Mini Pack', 'Biscuits & Cookies', 24, 17, 19, 456, 22, 240, 72),
      ('Lemon Chocolate Mini', 'Mini Pack', 'Biscuits & Cookies', 24, 16, 18, 432, 20, 240, 72),
      ('Choco Sweet Toast Mini', 'Mini Pack', 'Biscuits & Cookies', 24, 17, 19, 456, 22, 240, 72),
      ('Butter Naty Economy', 'Economy', 'Biscuits & Cookies', 24, 24, 27, 648, 30, 192, 48),
      ('Sugar Free Standard 50 Takar', 'Standard', 'Biscuits & Cookies', 24, 41, 45, 1080, 50, 192, 48),
      ('White Digestive', 'Standard', 'Biscuits & Cookies', 24, 42, 46, 1104, 52, 168, 48),
      ('Digestive Plain', 'Standard', 'Biscuits & Cookies', 24, 40, 45, 1080, 50, 168, 48),
      ('Brown Cookie Economy 24', 'Economy 24', 'Biscuits & Cookies', 24, 25, 28, 672, 32, 192, 48),
      ('La Coconut Standard', 'Standard', 'Biscuits & Cookies', 24, 38, 42, 1008, 48, 168, 48),
      ('New Milk Marie Economy', 'Economy', 'Biscuits & Cookies', 24, 24, 27, 648, 30, 192, 48),
      ('Kheermalai Economy', 'Economy', 'Biscuits & Cookies', 24, 25, 28, 672, 32, 192, 48),
      ('White Nik Nak Junior', 'Junior', 'Biscuits & Cookies', 24, 16, 18, 432, 20, 240, 72),
      ('Crunch Wafer', 'Standard', 'Wafers', 24, 17, 19, 456, 22, 240, 72),
      ('Mama Wafer Mini Milk', 'Mini', 'Wafers', 24, 8, 9, 216, 10, 360, 96),
      ('Imperial Remote Battery', 'AAA Pair', 'Battery', 24, 20, 24, 576, 30, 240, 48),
      ('Imperial Pencil Battery', 'AA Pair', 'Battery', 24, 22, 26, 624, 32, 240, 48),
      ('Tarzan and Jane Chips', 'Standard', 'Chips & Snacks', 24, 8, 9, 216, 10, 360, 96),
      ('Pillow Chocolate Chips', 'Standard', 'Chips & Snacks', 24, 12, 13.5, 324, 15, 288, 72),
      ('Kurmure Chips Masala', 'Standard', 'Chips & Snacks', 24, 8, 9, 216, 10, 360, 96),
      ('Potato Chips Standard', 'Standard', 'Chips & Snacks', 24, 16, 18, 432, 20, 240, 72),
      ('Potato Chips Mini', 'Mini', 'Chips & Snacks', 24, 8, 9, 216, 10, 360, 96),
      ('Strawberry Chocolate Chips', 'Standard', 'Chips & Snacks', 24, 12, 13.5, 324, 15, 288, 72),
      ('Motor Bhaja Mini', 'Mini', 'Chips & Snacks', 24, 8, 9, 216, 10, 360, 96),
      ('Tok Mishti Jhal Chanachur Standard', 'Standard', 'Chips & Snacks', 24, 20, 22.5, 540, 25, 192, 48),
      ('Haque Lachha Semai', '200g', 'Food & Semai', 20, 38, 42, 840, 48, 160, 40);

    INSERT INTO sales_reps (name, phone, area_route, status, current_balance) VALUES
      ('Tariqul Islam', '01712-345601', 'Mirpur 1 - 10 Route', 'Active', 0),
      ('Mahmudul Hasan', '01819-456702', 'Uttara & Tongi Market', 'Active', 450),
      ('Sajid Rahman', '01911-567803', 'Dhanmondi & New Market', 'Active', 0),
      ('Kamrul Chowdhury', '01675-678904', 'Jatrabari Wholesale', 'Inactive', 0);

    INSERT INTO retailers (shop_name, owner, phone, address, total_due, credit_limit) VALUES
      ('Bismillah General Store', 'Haji Abdul Karim', '01715-112233', 'Mirpur 10, Block C', 8400, 25000),
      ('Mayer Doa Super Shop', 'Rofiqul Islam', '01812-334455', 'Uttara Sector 7', 19200, 20000),
      ('Bhai Bhai Enterprise', 'Sohel Mia', '01914-556677', 'Dhanmondi Road 15', 4200, 30000),
      ('Al-Madina Mart', 'Nasir Uddin', '01733-778899', 'Mirpur 1 Bazar', 27500, 25000),
      ('City Corner Traders', 'Faruk Ahmed', '01688-990011', 'Tongi Station Road', 0, 15000);
  END IF;
END $$;
