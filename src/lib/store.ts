import { getDb, runInTransaction } from "@/lib/db";
import { getSupabaseClient } from "@/lib/supabase";
import { pushSheetsEvent } from "@/lib/sheetsSync";
import { todayISO } from "@/lib/format";
import type {
  BusinessSettings,
  DailyBreakdownRow,
  DailyChallan,
  DuePayment,
  Invoice,
  InvoiceItem,
  Product,
  Retailer,
  SalesRep,
  SrSettlement,
} from "@/lib/types";

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeProduct(row: Record<string, unknown>): Product {
  return {
    id: num(row.id),
    name: String(row.name ?? ""),
    size: String(row.size ?? ""),
    category: String(row.category ?? "General"),
    bundle_size: Math.max(1, Math.floor(num(row.bundle_size, 1))),
    cost_price: num(row.cost_price),
    unit_price: num(row.unit_price),
    bundle_price: num(row.bundle_price),
    mrp: num(row.mrp),
    current_stock: Math.floor(num(row.current_stock)),
    min_stock_alert: Math.floor(num(row.min_stock_alert, 100)),
    created_at: String(row.created_at ?? ""),
  };
}

function normalizeSettings(rows: { key: string; value: string }[]): BusinessSettings {
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    company_name: map.company_name || "Metro Trade Distribution",
    tagline: map.tagline || "Smart Wholesale & FMCG Supply Hub",
    phone: map.phone || "",
    address: map.address || "",
    currency: map.currency || "৳",
    sheets_webhook_url: map.sheets_webhook_url || "",
  };
}

async function fetchAllTablesFromSupabase() {
  const sb = getSupabaseClient()!;
  const [
    settingsRes,
    productsRes,
    srsRes,
    retailersRes,
    challansRes,
    challanItemsRes,
    invoicesRes,
    invoiceItemsRes,
    paymentsRes,
    settlementsRes,
  ] = await Promise.all([
    sb.from("settings").select("key, value"),
    sb.from("products").select("*").order("id", { ascending: false }),
    sb.from("sales_reps").select("*").order("id", { ascending: true }),
    sb.from("retailers").select("*").order("total_due", { ascending: false }),
    sb.from("daily_challans").select("*").order("id", { ascending: false }),
    sb.from("challan_items").select("*").order("id", { ascending: true }),
    sb.from("invoices").select("*").order("id", { ascending: false }),
    sb.from("invoice_items").select("*").order("id", { ascending: true }),
    sb.from("due_payments").select("*").order("id", { ascending: false }),
    sb.from("sr_settlements").select("*").order("id", { ascending: false }),
  ]);

  const errors = [
    settingsRes.error,
    productsRes.error,
    srsRes.error,
    retailersRes.error,
    challansRes.error,
    challanItemsRes.error,
    invoicesRes.error,
    invoiceItemsRes.error,
    paymentsRes.error,
    settlementsRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw new Error(errors[0]!.message);
  }

  return {
    settings: normalizeSettings((settingsRes.data ?? []) as { key: string; value: string }[]),
    products: (productsRes.data ?? []).map((r) => normalizeProduct(r as Record<string, unknown>)),
    srs: (srsRes.data ?? []).map((r) => ({
      ...(r as Record<string, unknown>),
      id: num(r.id),
      current_balance: num(r.current_balance),
    })) as SalesRep[],
    retailers: (retailersRes.data ?? []).map((r) => ({
      ...(r as Record<string, unknown>),
      id: num(r.id),
      total_due: num(r.total_due),
      credit_limit: num(r.credit_limit),
    })) as Retailer[],
    challans: (challansRes.data ?? []).map((r) => ({
      ...(r as Record<string, unknown>),
      id: num(r.id),
      sr_id: num(r.sr_id),
      total_bundle_issued: num(r.total_bundle_issued),
      total_value: num(r.total_value),
    })) as DailyChallan[],
    challanItems: (challanItemsRes.data ?? []) as Record<string, unknown>[],
    invoices: (invoicesRes.data ?? []).map((r) => ({
      ...(r as Record<string, unknown>),
      id: num(r.id),
      challan_id: r.challan_id ? num(r.challan_id) : null,
      shop_id: r.shop_id ? num(r.shop_id) : null,
      sr_id: num(r.sr_id),
      subtotal: num(r.subtotal),
      discount: num(r.discount),
      total_bill: num(r.total_bill),
      cash_received: num(r.cash_received),
      due_amount: num(r.due_amount),
      date: String(r.date ?? ""),
    })) as Invoice[],
    invoiceItems: (invoiceItemsRes.data ?? []).map((r) => ({
      ...(r as Record<string, unknown>),
      id: num(r.id),
      invoice_id: num(r.invoice_id),
      product_id: num(r.product_id),
      bundles: num(r.bundles),
      loose_pcs: num(r.loose_pcs),
      total_pcs: num(r.total_pcs),
      unit_cost: num(r.unit_cost),
      unit_price: num(r.unit_price),
      line_total: num(r.line_total),
    })) as InvoiceItem[],
    payments: (paymentsRes.data ?? []).map((r) => ({
      ...(r as Record<string, unknown>),
      id: num(r.id),
      shop_id: num(r.shop_id),
      sr_id: r.sr_id ? num(r.sr_id) : null,
      amount: num(r.amount),
      paid_at: String(r.paid_at ?? ""),
    })) as DuePayment[],
    settlements: (settlementsRes.data ?? []).map((r) => ({
      ...(r as Record<string, unknown>),
      id: num(r.id),
      challan_id: r.challan_id ? num(r.challan_id) : null,
      sr_id: num(r.sr_id),
      total_stock_value: num(r.total_stock_value),
      cash_deposited: num(r.cash_deposited),
      market_due: num(r.market_due),
      return_value: num(r.return_value),
      shortage: num(r.shortage),
    })) as SrSettlement[],
  };
}

function fetchAllTablesFromSqlite() {
  const db = getDb();
  return {
    settings: normalizeSettings(
      db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[]
    ),
    products: (db.prepare("SELECT * FROM products ORDER BY id DESC").all() as Record<string, unknown>[]).map(
      normalizeProduct
    ),
    srs: db.prepare("SELECT * FROM sales_reps ORDER BY id ASC").all() as unknown as SalesRep[],
    retailers: db
      .prepare("SELECT * FROM retailers ORDER BY total_due DESC, id ASC")
      .all() as unknown as Retailer[],
    challans: db.prepare("SELECT * FROM daily_challans ORDER BY id DESC").all() as unknown as DailyChallan[],
    challanItems: db.prepare("SELECT * FROM challan_items ORDER BY id ASC").all() as Record<string, unknown>[],
    invoices: db.prepare("SELECT * FROM invoices ORDER BY id DESC").all() as unknown as Invoice[],
    invoiceItems: db
      .prepare("SELECT * FROM invoice_items ORDER BY id ASC")
      .all() as unknown as InvoiceItem[],
    payments: db.prepare("SELECT * FROM due_payments ORDER BY id DESC").all() as unknown as DuePayment[],
    settlements: db.prepare("SELECT * FROM sr_settlements ORDER BY id DESC").all() as unknown as SrSettlement[],
  };
}

async function loadSnapshot() {
  if (getSupabaseClient()) {
    return fetchAllTablesFromSupabase();
  }
  return fetchAllTablesFromSqlite();
}

export async function getDashboardData() {
  const snap = await loadSnapshot();
  const today = todayISO();

  const todayInvs = snap.invoices.filter((i) => i.date.slice(0, 10) === today);
  const todaySales = {
    total_sales: todayInvs.reduce((s, i) => s + i.total_bill, 0),
    total_cash: todayInvs.reduce((s, i) => s + i.cash_received, 0),
    total_new_due: todayInvs.reduce((s, i) => s + i.due_amount, 0),
    invoice_count: todayInvs.length,
    due_collected: snap.payments
      .filter((p) => p.paid_at.slice(0, 10) === today)
      .reduce((s, p) => s + p.amount, 0),
  };

  const lowStockProducts = snap.products
    .filter((p) => p.current_stock <= p.min_stock_alert)
    .sort((a, b) => a.current_stock / Math.max(1, a.min_stock_alert) - b.current_stock / Math.max(1, b.min_stock_alert))
    .slice(0, 6);

  const inventoryStats = {
    product_count: snap.products.length,
    total_pcs: snap.products.reduce((s, p) => s + p.current_stock, 0),
    stock_value: snap.products.reduce((s, p) => s + p.current_stock * p.unit_price, 0),
    low_stock_count: snap.products.filter((p) => p.current_stock <= p.min_stock_alert).length,
  };

  const srMap = new Map(snap.srs.map((s) => [s.id, s]));
  const shopMap = new Map(snap.retailers.map((r) => [r.id, r]));

  const pendingChallans = snap.challans
    .filter((c) => c.status === "Issued")
    .map((c) => {
      const sr = srMap.get(c.sr_id);
      return { ...c, sr_name: sr?.name ?? "Unknown", sr_route: sr?.area_route ?? "" };
    });

  const srRanking = snap.srs
    .filter((s) => s.status === "Active")
    .map((s) => {
      const myInvs = snap.invoices.filter((i) => i.sr_id === s.id);
      const myPays = snap.payments.filter((p) => p.sr_id === s.id);
      return {
        ...s,
        total_cash_collected:
          myInvs.reduce((acc, i) => acc + i.cash_received, 0) +
          myPays.reduce((acc, p) => acc + p.amount, 0),
        total_sales: myInvs.reduce((acc, i) => acc + i.total_bill, 0),
        total_new_due: myInvs.reduce((acc, i) => acc + i.due_amount, 0),
      };
    })
    .sort((a, b) => b.total_cash_collected - a.total_cash_collected || b.total_sales - a.total_sales);

  const retailerSummary = {
    total_market_due: snap.retailers.reduce((s, r) => s + r.total_due, 0),
    over_limit_count: snap.retailers.filter((r) => r.total_due > r.credit_limit).length,
  };

  const recentInvoices = snap.invoices.slice(0, 6).map((i) => ({
    ...i,
    shop_name: i.shop_id ? shopMap.get(i.shop_id)?.shop_name ?? null : null,
    sr_name: srMap.get(i.sr_id)?.name ?? "Unknown",
  }));

  return {
    mode: getSupabaseClient() ? "supabase" : "sqlite",
    settings: snap.settings,
    today,
    todaySales,
    inventoryStats,
    lowStockProducts,
    pendingChallans,
    srRanking,
    retailerSummary,
    recentInvoices,
  };
}

export async function listProducts() {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb.from("products").select("*").order("id", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => normalizeProduct(r as Record<string, unknown>));
  }
  const db = getDb();
  return (db.prepare("SELECT * FROM products ORDER BY id DESC").all() as Record<string, unknown>[]).map(
    normalizeProduct
  );
}

export async function createProduct(input: Partial<Product>) {
  const name = String(input.name ?? "").trim();
  const size = String(input.size ?? "").trim();
  const category = String(input.category ?? "General").trim() || "General";
  const bundleSize = Math.max(1, Math.floor(num(input.bundle_size, 1)));
  const unitPrice = num(input.unit_price);
  const costPrice = input.cost_price !== undefined ? num(input.cost_price) : Number((unitPrice * 0.9).toFixed(2));
  const bundlePrice =
    input.bundle_price !== undefined ? num(input.bundle_price) : Number((unitPrice * bundleSize).toFixed(2));
  const mrp = num(input.mrp);
  const currentStock = Math.max(0, Math.floor(num(input.current_stock)));
  const minStockAlert = Math.max(0, Math.floor(num(input.min_stock_alert, bundleSize * 5)));

  if (!name || unitPrice < 0 || bundlePrice < 0 || costPrice < 0) {
    throw new Error("Product name and valid prices are required.");
  }

  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from("products")
      .insert({
        name,
        size,
        category,
        bundle_size: bundleSize,
        cost_price: costPrice,
        unit_price: unitPrice,
        bundle_price: bundlePrice,
        mrp,
        current_stock: currentStock,
        min_stock_alert: minStockAlert,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizeProduct(data as Record<string, unknown>);
  }

  const db = getDb();
  const res = db
    .prepare(
      `INSERT INTO products (name, size, category, bundle_size, cost_price, unit_price, bundle_price, mrp, current_stock, min_stock_alert)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(name, size, category, bundleSize, costPrice, unitPrice, bundlePrice, mrp, currentStock, minStockAlert);
  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(Number(res.lastInsertRowid)) as Record<
    string,
    unknown
  >;
  const created = normalizeProduct(row);
  void pushSheetsEvent("product", created);
  return created;
}

export async function bulkUpdateProducts(
  items: {
    id: number;
    bundle_size: number;
    cost_price: number;
    unit_price: number;
    mrp: number;
    current_stock: number;
  }[]
) {
  const updated: Product[] = [];
  for (const item of items) {
    const bundleSize = Math.max(1, Math.floor(num(item.bundle_size, 1)));
    const unitPrice = Math.max(0, num(item.unit_price));
    const p = await updateProduct(num(item.id), {
      bundle_size: bundleSize,
      cost_price: Math.max(0, num(item.cost_price)),
      unit_price: unitPrice,
      bundle_price: Number((unitPrice * bundleSize).toFixed(2)),
      mrp: Math.max(0, num(item.mrp)),
      current_stock: Math.max(0, Math.floor(num(item.current_stock))),
    });
    updated.push(p);
  }
  return updated;
}

export async function updateProduct(id: number, input: Partial<Product>) {
  const sb = getSupabaseClient();
  if (sb) {
    const { data: existing, error: fetchErr } = await sb.from("products").select("*").eq("id", id).single();
    if (fetchErr || !existing) throw new Error("Product not found");
    const bundleSize =
      input.bundle_size !== undefined ? Math.max(1, Math.floor(num(input.bundle_size))) : num(existing.bundle_size);
    const unitPrice = input.unit_price !== undefined ? num(input.unit_price) : num(existing.unit_price);
    const patch = {
      name: input.name !== undefined ? String(input.name).trim() : existing.name,
      size: input.size !== undefined ? String(input.size).trim() : existing.size,
      category: input.category !== undefined ? String(input.category).trim() : existing.category,
      bundle_size: bundleSize,
      cost_price: input.cost_price !== undefined ? num(input.cost_price) : num(existing.cost_price),
      unit_price: unitPrice,
      bundle_price:
        input.bundle_price !== undefined ? num(input.bundle_price) : Number((unitPrice * bundleSize).toFixed(2)),
      mrp: input.mrp !== undefined ? num(input.mrp) : num(existing.mrp),
      current_stock:
        input.current_stock !== undefined ? Math.max(0, Math.floor(num(input.current_stock))) : num(existing.current_stock),
      min_stock_alert:
        input.min_stock_alert !== undefined
          ? Math.max(0, Math.floor(num(input.min_stock_alert)))
          : num(existing.min_stock_alert),
    };
    const { data, error } = await sb.from("products").update(patch).eq("id", id).select().single();
    if (error) throw new Error(error.message);
    return normalizeProduct(data as Record<string, unknown>);
  }

  const db = getDb();
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  if (!existing) throw new Error("Product not found");
  const bundleSize =
    input.bundle_size !== undefined ? Math.max(1, Math.floor(num(input.bundle_size))) : num(existing.bundle_size);
  const unitPrice = input.unit_price !== undefined ? num(input.unit_price) : num(existing.unit_price);
  db.prepare(
    `UPDATE products
     SET name = ?, size = ?, category = ?, bundle_size = ?, cost_price = ?, unit_price = ?, bundle_price = ?, mrp = ?, current_stock = ?, min_stock_alert = ?
     WHERE id = ?`
  ).run(
    input.name !== undefined ? String(input.name).trim() : String(existing.name),
    input.size !== undefined ? String(input.size).trim() : String(existing.size),
    input.category !== undefined ? String(input.category).trim() : String(existing.category),
    bundleSize,
    input.cost_price !== undefined ? num(input.cost_price) : num(existing.cost_price),
    unitPrice,
    input.bundle_price !== undefined ? num(input.bundle_price) : Number((unitPrice * bundleSize).toFixed(2)),
    input.mrp !== undefined ? num(input.mrp) : num(existing.mrp),
    input.current_stock !== undefined ? Math.max(0, Math.floor(num(input.current_stock))) : num(existing.current_stock),
    input.min_stock_alert !== undefined
      ? Math.max(0, Math.floor(num(input.min_stock_alert)))
      : num(existing.min_stock_alert),
    id
  );
  return normalizeProduct(db.prepare("SELECT * FROM products WHERE id = ?").get(id) as Record<string, unknown>);
}

export async function restockProduct(id: number, addPcs: number) {
  const qty = Math.floor(addPcs);
  if (!id || !Number.isFinite(qty) || qty <= 0) {
    throw new Error("Valid product ID and positive stock pieces required");
  }
  const sb = getSupabaseClient();
  if (sb) {
    const { data: existing, error } = await sb.from("products").select("*").eq("id", id).single();
    if (error || !existing) throw new Error("Product not found");
    const { data, error: updErr } = await sb
      .from("products")
      .update({ current_stock: num(existing.current_stock) + qty })
      .eq("id", id)
      .select()
      .single();
    if (updErr) throw new Error(updErr.message);
    return normalizeProduct(data as Record<string, unknown>);
  }
  const db = getDb();
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!existing) throw new Error("Product not found");
  db.prepare("UPDATE products SET current_stock = current_stock + ? WHERE id = ?").run(qty, id);
  return normalizeProduct(db.prepare("SELECT * FROM products WHERE id = ?").get(id) as Record<string, unknown>);
}

export async function deleteProduct(id: number) {
  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from("products").delete().eq("id", id);
    if (error) throw new Error("Cannot delete product because it has linked challans or invoices.");
    return;
  }
  const db = getDb();
  try {
    db.prepare("DELETE FROM products WHERE id = ?").run(id);
  } catch {
    throw new Error("Cannot delete product because it has linked challans or invoices.");
  }
}

export async function listSrsWithStats() {
  const snap = await loadSnapshot();
  return snap.srs.map((s) => {
    const myChallans = snap.challans.filter((c) => c.sr_id === s.id);
    const myInvs = snap.invoices.filter((i) => i.sr_id === s.id);
    const myPays = snap.payments.filter((p) => p.sr_id === s.id);
    return {
      ...s,
      challan_count: myChallans.length,
      total_issued_value: myChallans.reduce((acc, c) => acc + c.total_value, 0),
      total_sales: myInvs.reduce((acc, i) => acc + i.total_bill, 0),
      total_cash_collected:
        myInvs.reduce((acc, i) => acc + i.cash_received, 0) + myPays.reduce((acc, p) => acc + p.amount, 0),
    };
  });
}

export async function createSr(input: { name: string; phone: string; area_route: string; status?: string }) {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const areaRoute = input.area_route.trim();
  const status = input.status === "Inactive" ? "Inactive" : "Active";
  if (!name || !phone || !areaRoute) throw new Error("Name, phone, and route are required");

  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from("sales_reps")
      .insert({ name, phone, area_route: areaRoute, status, current_balance: 0 })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }
  const db = getDb();
  const res = db
    .prepare("INSERT INTO sales_reps (name, phone, area_route, status, current_balance) VALUES (?, ?, ?, ?, 0)")
    .run(name, phone, areaRoute, status);
  return db.prepare("SELECT * FROM sales_reps WHERE id = ?").get(Number(res.lastInsertRowid));
}

export async function updateSr(
  id: number,
  input: { action?: string; amount?: number; name?: string; phone?: string; area_route?: string; status?: string }
) {
  const sb = getSupabaseClient();
  if (sb) {
    const { data: existing, error } = await sb.from("sales_reps").select("*").eq("id", id).single();
    if (error || !existing) throw new Error("Sales rep not found");
    if (input.action === "settle_liability") {
      const nextBal = Math.max(0, num(existing.current_balance) - Math.max(0, num(input.amount)));
      const { data, error: updErr } = await sb
        .from("sales_reps")
        .update({ current_balance: nextBal })
        .eq("id", id)
        .select()
        .single();
      if (updErr) throw new Error(updErr.message);
      return data;
    }
    const { data, error: updErr } = await sb
      .from("sales_reps")
      .update({
        name: input.name !== undefined ? input.name.trim() : existing.name,
        phone: input.phone !== undefined ? input.phone.trim() : existing.phone,
        area_route: input.area_route !== undefined ? input.area_route.trim() : existing.area_route,
        status: input.status !== undefined ? (input.status === "Inactive" ? "Inactive" : "Active") : existing.status,
      })
      .eq("id", id)
      .select()
      .single();
    if (updErr) throw new Error(updErr.message);
    return data;
  }

  const db = getDb();
  const existing = db.prepare("SELECT * FROM sales_reps WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  if (!existing) throw new Error("Sales rep not found");
  if (input.action === "settle_liability") {
    const payAmt = Math.max(0, num(input.amount));
    db.prepare("UPDATE sales_reps SET current_balance = MAX(0, current_balance - ?) WHERE id = ?").run(payAmt, id);
    return db.prepare("SELECT * FROM sales_reps WHERE id = ?").get(id);
  }
  db.prepare("UPDATE sales_reps SET name = ?, phone = ?, area_route = ?, status = ? WHERE id = ?").run(
    input.name !== undefined ? input.name.trim() : String(existing.name),
    input.phone !== undefined ? input.phone.trim() : String(existing.phone),
    input.area_route !== undefined ? input.area_route.trim() : String(existing.area_route),
    input.status !== undefined ? (input.status === "Inactive" ? "Inactive" : "Active") : String(existing.status),
    id
  );
  return db.prepare("SELECT * FROM sales_reps WHERE id = ?").get(id);
}

export async function listChallans() {
  const snap = await loadSnapshot();
  const srMap = new Map(snap.srs.map((s) => [s.id, s]));
  const prodMap = new Map(snap.products.map((p) => [p.id, p]));
  const byChallan = new Map<number, Record<string, unknown>[]>();
  for (const item of snap.challanItems) {
    const cid = num(item.challan_id);
    const p = prodMap.get(num(item.product_id));
    const list = byChallan.get(cid) ?? [];
    list.push({
      ...item,
      id: num(item.id),
      challan_id: cid,
      product_id: num(item.product_id),
      bundles: num(item.bundles),
      loose_pcs: num(item.loose_pcs),
      total_pcs: num(item.total_pcs),
      unit_price: num(item.unit_price),
      line_value: num(item.line_value),
      product_name: p?.name ?? "Product",
      product_size: p?.size ?? "",
      bundle_size: p?.bundle_size ?? 1,
      bundle_price: p?.bundle_price ?? 0,
    });
    byChallan.set(cid, list);
  }
  return snap.challans.map((c) => {
    const sr = srMap.get(c.sr_id);
    return {
      ...c,
      sr_name: sr?.name ?? "Unknown",
      sr_route: sr?.area_route ?? "",
      sr_phone: sr?.phone ?? "",
      items: byChallan.get(c.id) ?? [],
    };
  });
}

export async function issueChallan(input: {
  sr_id: number;
  issue_date?: string;
  items: { product_id: number; bundles: number; loose_pcs: number }[];
}) {
  const srId = num(input.sr_id);
  const issueDate = String(input.issue_date || todayISO()).slice(0, 10);
  if (!srId || !input.items?.length) throw new Error("Select an SR and at least one product.");

  const sb = getSupabaseClient();
  if (sb) {
    const { data: sr } = await sb.from("sales_reps").select("id").eq("id", srId).single();
    if (!sr) throw new Error("Sales rep not found.");

    const { data: allProds } = await sb.from("products").select("*");
    const prodMap = new Map((allProds ?? []).map((p) => [num(p.id), normalizeProduct(p as Record<string, unknown>)]));

    let totalBundlesEq = 0;
    let totalValue = 0;
    const prepared: {
      product_id: number;
      bundles: number;
      loose_pcs: number;
      total_pcs: number;
      unit_price: number;
      line_value: number;
      next_stock: number;
    }[] = [];

    for (const row of input.items) {
      const pid = num(row.product_id);
      const bundles = Math.max(0, Math.floor(num(row.bundles)));
      const loose = Math.max(0, Math.floor(num(row.loose_pcs)));
      if (!pid || (bundles === 0 && loose === 0)) continue;
      const prod = prodMap.get(pid);
      if (!prod) throw new Error(`Product #${pid} not found.`);
      const totalPcs = bundles * prod.bundle_size + loose;
      if (totalPcs > prod.current_stock) {
        throw new Error(`Insufficient godown stock for ${prod.name}: requested ${totalPcs} pcs, available ${prod.current_stock} pcs.`);
      }
      const lineValue = Number((bundles * prod.bundle_price + loose * prod.unit_price).toFixed(2));
      totalBundlesEq += totalPcs / prod.bundle_size;
      totalValue += lineValue;
      prepared.push({
        product_id: pid,
        bundles,
        loose_pcs: loose,
        total_pcs: totalPcs,
        unit_price: prod.unit_price,
        line_value: lineValue,
        next_stock: prod.current_stock - totalPcs,
      });
    }

    if (prepared.length === 0) throw new Error("Enter positive bundle or piece quantities.");

    const { count } = await sb.from("daily_challans").select("*", { count: "exact", head: true }).eq("issue_date", issueDate);
    const challanNo = `CH-${issueDate.replace(/-/g, "")}-${String((count ?? 0) + 1).padStart(3, "0")}`;

    const { data: challan, error: chErr } = await sb
      .from("daily_challans")
      .insert({
        challan_no: challanNo,
        sr_id: srId,
        issue_date: issueDate,
        total_bundle_issued: Number(totalBundlesEq.toFixed(2)),
        total_value: Number(totalValue.toFixed(2)),
        status: "Issued",
      })
      .select()
      .single();
    if (chErr || !challan) throw new Error(chErr?.message ?? "Failed to create challan");

    await sb.from("challan_items").insert(
      prepared.map((it) => ({
        challan_id: challan.id,
        product_id: it.product_id,
        bundles: it.bundles,
        loose_pcs: it.loose_pcs,
        total_pcs: it.total_pcs,
        unit_price: it.unit_price,
        line_value: it.line_value,
      }))
    );

    for (const it of prepared) {
      await sb.from("products").update({ current_stock: it.next_stock }).eq("id", it.product_id);
    }

    return challan;
  }

  const db = getDb();
  const sr = db.prepare("SELECT * FROM sales_reps WHERE id = ?").get(srId);
  if (!sr) throw new Error("Sales rep not found.");

  return runInTransaction(db, () => {
    let totalBundlesEquivalent = 0;
    let totalValue = 0;
    const preparedItems: {
      product_id: number;
      bundles: number;
      loose_pcs: number;
      total_pcs: number;
      unit_price: number;
      line_value: number;
    }[] = [];

    for (const row of input.items) {
      const productId = num(row.product_id);
      const bundles = Math.max(0, Math.floor(num(row.bundles)));
      const loosePcs = Math.max(0, Math.floor(num(row.loose_pcs)));
      if (!productId || (bundles === 0 && loosePcs === 0)) continue;

      const product = db.prepare("SELECT * FROM products WHERE id = ?").get(productId) as
        | { id: number; name: string; bundle_size: number; unit_price: number; bundle_price: number; current_stock: number }
        | undefined;
      if (!product) throw new Error(`Product #${productId} not found.`);

      const totalPcs = bundles * product.bundle_size + loosePcs;
      if (totalPcs > product.current_stock) {
        throw new Error(
          `Insufficient godown stock for ${product.name}: requested ${totalPcs} pcs, available ${product.current_stock} pcs.`
        );
      }

      const lineValue = Number((bundles * product.bundle_price + loosePcs * product.unit_price).toFixed(2));
      totalBundlesEquivalent += totalPcs / product.bundle_size;
      totalValue += lineValue;

      preparedItems.push({
        product_id: product.id,
        bundles,
        loose_pcs: loosePcs,
        total_pcs: totalPcs,
        unit_price: product.unit_price,
        line_value: lineValue,
      });
    }

    if (preparedItems.length === 0) throw new Error("Enter positive bundle or piece quantities.");

    const countToday = db
      .prepare("SELECT COUNT(*) AS cnt FROM daily_challans WHERE issue_date = ?")
      .get(issueDate) as { cnt: number };
    const challanNo = `CH-${issueDate.replace(/-/g, "")}-${String(countToday.cnt + 1).padStart(3, "0")}`;

    const insertChallan = db
      .prepare(
        `INSERT INTO daily_challans (challan_no, sr_id, issue_date, total_bundle_issued, total_value, status)
         VALUES (?, ?, ?, ?, ?, 'Issued')`
      )
      .run(challanNo, srId, issueDate, Number(totalBundlesEquivalent.toFixed(2)), Number(totalValue.toFixed(2)));

    const challanId = Number(insertChallan.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO challan_items (challan_id, product_id, bundles, loose_pcs, total_pcs, unit_price, line_value)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const deductStock = db.prepare("UPDATE products SET current_stock = current_stock - ? WHERE id = ?");

    for (const item of preparedItems) {
      insertItem.run(challanId, item.product_id, item.bundles, item.loose_pcs, item.total_pcs, item.unit_price, item.line_value);
      deductStock.run(item.total_pcs, item.product_id);
    }

    return db.prepare("SELECT * FROM daily_challans WHERE id = ?").get(challanId);
  });
}

export async function listInvoices() {
  const snap = await loadSnapshot();
  const srMap = new Map(snap.srs.map((s) => [s.id, s]));
  const shopMap = new Map(snap.retailers.map((r) => [r.id, r]));
  const prodMap = new Map(snap.products.map((p) => [p.id, p]));

  const byInv = new Map<number, InvoiceItem[]>();
  for (const item of snap.invoiceItems) {
    const p = prodMap.get(item.product_id);
    const list = byInv.get(item.invoice_id) ?? [];
    list.push({
      ...item,
      product_name: p?.name ?? "Product",
      product_size: p?.size ?? "",
      bundle_size: p?.bundle_size ?? 1,
    });
    byInv.set(item.invoice_id, list);
  }

  return snap.invoices.slice(0, 100).map((inv) => {
    const shop = inv.shop_id ? shopMap.get(inv.shop_id) : undefined;
    return {
      ...inv,
      shop_name: shop?.shop_name ?? null,
      shop_phone: shop?.phone ?? null,
      shop_address: shop?.address ?? null,
      sr_name: srMap.get(inv.sr_id)?.name ?? "Unknown",
      items: byInv.get(inv.id) ?? [],
    };
  });
}

export async function createInvoice(input: {
  sr_id: number;
  shop_id: number | null;
  challan_id: number | null;
  discount: number;
  cash_received: number;
  deduct_from_godown: boolean;
  items: { product_id: number; bundles: number; loose_pcs: number }[];
}) {
  const srId = num(input.sr_id);
  const shopId = input.shop_id ? num(input.shop_id) : null;
  const challanId = input.challan_id ? num(input.challan_id) : null;
  const discount = Math.max(0, num(input.discount));
  const cashInput = Math.max(0, num(input.cash_received));
  const deductGodown = Boolean(input.deduct_from_godown);
  if (!srId || !input.items?.length) throw new Error("Select an SR and add at least one item.");

  const sb = getSupabaseClient();
  if (sb) {
    const { data: allProds } = await sb.from("products").select("*");
    const prodMap = new Map((allProds ?? []).map((p) => [num(p.id), normalizeProduct(p as Record<string, unknown>)]));

    let subtotal = 0;
    const prepared: {
      product_id: number;
      bundles: number;
      loose_pcs: number;
      total_pcs: number;
      unit_cost: number;
      unit_price: number;
      line_total: number;
      next_stock: number;
    }[] = [];

    for (const row of input.items) {
      const pid = num(row.product_id);
      const bundles = Math.max(0, Math.floor(num(row.bundles)));
      const loose = Math.max(0, Math.floor(num(row.loose_pcs)));
      if (!pid || (bundles === 0 && loose === 0)) continue;
      const prod = prodMap.get(pid);
      if (!prod) throw new Error(`Product #${pid} not found.`);
      const totalPcs = bundles * prod.bundle_size + loose;
      if (deductGodown && totalPcs > prod.current_stock) {
        throw new Error(`Insufficient godown stock for ${prod.name}: requested ${totalPcs} pcs, available ${prod.current_stock} pcs.`);
      }
      const lineTotal = Number((bundles * prod.bundle_price + loose * prod.unit_price).toFixed(2));
      subtotal += lineTotal;
      prepared.push({
        product_id: pid,
        bundles,
        loose_pcs: loose,
        total_pcs: totalPcs,
        unit_cost: prod.cost_price,
        unit_price: prod.unit_price,
        line_total: lineTotal,
        next_stock: prod.current_stock - totalPcs,
      });
    }

    if (prepared.length === 0) throw new Error("Add positive quantities to generate an invoice.");
    const safeDiscount = Math.min(subtotal, discount);
    const totalBill = Number((subtotal - safeDiscount).toFixed(2));
    const cashReceived = Math.min(totalBill, cashInput);
    const dueAmount = Number(Math.max(0, totalBill - cashReceived).toFixed(2));
    if (dueAmount > 0 && !shopId) throw new Error("Select a Retailer shop when recording a credit/due sale.");

    const today = todayISO();
    const { count } = await sb.from("invoices").select("*", { count: "exact", head: true });
    const invoiceNo = `INV-${today.replace(/-/g, "")}-${String((count ?? 0) + 1).padStart(3, "0")}`;

    const { data: inv, error: invErr } = await sb
      .from("invoices")
      .insert({
        invoice_no: invoiceNo,
        challan_id: challanId,
        shop_id: shopId,
        sr_id: srId,
        subtotal: Number(subtotal.toFixed(2)),
        discount: Number(safeDiscount.toFixed(2)),
        total_bill: totalBill,
        cash_received: cashReceived,
        due_amount: dueAmount,
        date: new Date().toISOString(),
      })
      .select()
      .single();
    if (invErr || !inv) throw new Error(invErr?.message ?? "Failed to create invoice");

    await sb.from("invoice_items").insert(
      prepared.map((it) => ({
        invoice_id: inv.id,
        product_id: it.product_id,
        bundles: it.bundles,
        loose_pcs: it.loose_pcs,
        total_pcs: it.total_pcs,
        unit_cost: it.unit_cost,
        unit_price: it.unit_price,
        line_total: it.line_total,
      }))
    );

    if (deductGodown) {
      for (const it of prepared) {
        await sb.from("products").update({ current_stock: it.next_stock }).eq("id", it.product_id);
      }
    }

    if (shopId && dueAmount > 0) {
      const { data: shop } = await sb.from("retailers").select("total_due").eq("id", shopId).single();
      if (shop) {
        await sb.from("retailers").update({ total_due: num(shop.total_due) + dueAmount }).eq("id", shopId);
      }
    }

    const all = await listInvoices();
    return all.find((x) => x.id === num(inv.id)) ?? inv;
  }

  const db = getDb();
  return runInTransaction(db, () => {
    let subtotal = 0;
    const preparedItems: {
      product_id: number;
      bundles: number;
      loose_pcs: number;
      total_pcs: number;
      unit_cost: number;
      unit_price: number;
      line_total: number;
    }[] = [];

    for (const row of input.items) {
      const productId = num(row.product_id);
      const bundles = Math.max(0, Math.floor(num(row.bundles)));
      const loosePcs = Math.max(0, Math.floor(num(row.loose_pcs)));
      if (!productId || (bundles === 0 && loosePcs === 0)) continue;

      const product = db.prepare("SELECT * FROM products WHERE id = ?").get(productId) as
        | { id: number; name: string; bundle_size: number; cost_price: number; unit_price: number; bundle_price: number; current_stock: number }
        | undefined;
      if (!product) throw new Error(`Product #${productId} not found.`);

      const totalPcs = bundles * product.bundle_size + loosePcs;
      if (deductGodown && totalPcs > product.current_stock) {
        throw new Error(
          `Insufficient godown stock for ${product.name}: requested ${totalPcs} pcs, available ${product.current_stock} pcs.`
        );
      }

      const lineTotal = Number((bundles * product.bundle_price + loosePcs * product.unit_price).toFixed(2));
      subtotal += lineTotal;

      preparedItems.push({
        product_id: product.id,
        bundles,
        loose_pcs: loosePcs,
        total_pcs: totalPcs,
        unit_cost: product.cost_price,
        unit_price: product.unit_price,
        line_total: lineTotal,
      });
    }

    if (preparedItems.length === 0) throw new Error("Add positive quantities to generate an invoice.");

    const safeDiscount = Math.min(subtotal, discount);
    const totalBill = Number((subtotal - safeDiscount).toFixed(2));
    const cashReceived = Math.min(totalBill, cashInput);
    const dueAmount = Number(Math.max(0, totalBill - cashReceived).toFixed(2));

    if (dueAmount > 0 && !shopId) throw new Error("Select a Retailer shop when recording a credit/due sale.");

    const today = todayISO();
    const seqRow = db.prepare("SELECT COUNT(*) AS cnt FROM invoices").get() as { cnt: number };
    const invoiceNo = `INV-${today.replace(/-/g, "")}-${String(seqRow.cnt + 1).padStart(3, "0")}`;

    const insertInv = db
      .prepare(
        `INSERT INTO invoices (invoice_no, challan_id, shop_id, sr_id, subtotal, discount, total_bill, cash_received, due_amount, date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(invoiceNo, challanId, shopId, srId, Number(subtotal.toFixed(2)), Number(safeDiscount.toFixed(2)), totalBill, cashReceived, dueAmount, new Date().toISOString());

    const invoiceId = Number(insertInv.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO invoice_items (invoice_id, product_id, bundles, loose_pcs, total_pcs, unit_cost, unit_price, line_total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const deductStock = db.prepare("UPDATE products SET current_stock = current_stock - ? WHERE id = ?");

    for (const item of preparedItems) {
      insertItem.run(invoiceId, item.product_id, item.bundles, item.loose_pcs, item.total_pcs, item.unit_cost, item.unit_price, item.line_total);
      if (deductGodown) deductStock.run(item.total_pcs, item.product_id);
    }

    if (shopId && dueAmount > 0) {
      db.prepare("UPDATE retailers SET total_due = total_due + ? WHERE id = ?").run(dueAmount, shopId);
    }

    const created = db
      .prepare(
        `SELECT i.*, r.shop_name, r.phone AS shop_phone, r.address AS shop_address, s.name AS sr_name
         FROM invoices i
         LEFT JOIN retailers r ON r.id = i.shop_id
         JOIN sales_reps s ON s.id = i.sr_id
         WHERE i.id = ?`
      )
      .get(invoiceId) as Record<string, unknown>;

    const createdItems = db
      .prepare(
        `SELECT ii.*, p.name AS product_name, p.size AS product_size, p.bundle_size
         FROM invoice_items ii
         JOIN products p ON p.id = ii.product_id
         WHERE ii.invoice_id = ?`
      )
      .all(invoiceId);

    return { ...created, items: createdItems };
  });
}

export async function listRetailersLedger() {
  const snap = await loadSnapshot();
  const shopMap = new Map(snap.retailers.map((r) => [r.id, r]));
  const srMap = new Map(snap.srs.map((s) => [s.id, s]));

  const payments = snap.payments.slice(0, 100).map((p) => ({
    ...p,
    shop_name: shopMap.get(p.shop_id)?.shop_name ?? "Unknown",
    sr_name: p.sr_id ? srMap.get(p.sr_id)?.name ?? null : null,
  }));

  const creditInvoices = snap.invoices
    .filter((i) => i.shop_id !== null)
    .slice(0, 200)
    .map((i) => ({
      id: i.id,
      invoice_no: i.invoice_no,
      shop_id: i.shop_id,
      total_bill: i.total_bill,
      cash_received: i.cash_received,
      due_amount: i.due_amount,
      date: i.date,
      sr_name: srMap.get(i.sr_id)?.name ?? "Unknown",
    }));

  return { retailers: snap.retailers, payments, creditInvoices };
}

export async function createRetailer(input: Partial<Retailer>) {
  const shopName = String(input.shop_name ?? "").trim();
  const owner = String(input.owner ?? "").trim();
  const phone = String(input.phone ?? "").trim();
  const address = String(input.address ?? "").trim();
  const totalDue = Math.max(0, num(input.total_due));
  const creditLimit = Math.max(0, num(input.credit_limit, 25000));
  if (!shopName || !owner || !phone) throw new Error("Shop name, owner, and phone are required.");

  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb
      .from("retailers")
      .insert({ shop_name: shopName, owner, phone, address, total_due: totalDue, credit_limit: creditLimit })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }
  const db = getDb();
  const res = db
    .prepare("INSERT INTO retailers (shop_name, owner, phone, address, total_due, credit_limit) VALUES (?, ?, ?, ?, ?, ?)")
    .run(shopName, owner, phone, address, totalDue, creditLimit);
  return db.prepare("SELECT * FROM retailers WHERE id = ?").get(Number(res.lastInsertRowid));
}

export async function updateRetailer(id: number, input: Partial<Retailer>) {
  const sb = getSupabaseClient();
  if (sb) {
    const { data: existing, error } = await sb.from("retailers").select("*").eq("id", id).single();
    if (error || !existing) throw new Error("Retailer not found");
    const { data, error: updErr } = await sb
      .from("retailers")
      .update({
        shop_name: input.shop_name !== undefined ? input.shop_name.trim() : existing.shop_name,
        owner: input.owner !== undefined ? input.owner.trim() : existing.owner,
        phone: input.phone !== undefined ? input.phone.trim() : existing.phone,
        address: input.address !== undefined ? input.address.trim() : existing.address,
        credit_limit: input.credit_limit !== undefined ? Math.max(0, num(input.credit_limit)) : num(existing.credit_limit),
      })
      .eq("id", id)
      .select()
      .single();
    if (updErr) throw new Error(updErr.message);
    return data;
  }
  const db = getDb();
  const existing = db.prepare("SELECT * FROM retailers WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  if (!existing) throw new Error("Retailer not found");
  db.prepare("UPDATE retailers SET shop_name = ?, owner = ?, phone = ?, address = ?, credit_limit = ? WHERE id = ?").run(
    input.shop_name !== undefined ? input.shop_name.trim() : String(existing.shop_name),
    input.owner !== undefined ? input.owner.trim() : String(existing.owner),
    input.phone !== undefined ? input.phone.trim() : String(existing.phone),
    input.address !== undefined ? input.address.trim() : String(existing.address),
    input.credit_limit !== undefined ? Math.max(0, num(input.credit_limit)) : num(existing.credit_limit),
    id
  );
  return db.prepare("SELECT * FROM retailers WHERE id = ?").get(id);
}

export async function collectDue(input: { shop_id: number; sr_id: number | null; amount: number; note?: string }) {
  const shopId = num(input.shop_id);
  const srId = input.sr_id ? num(input.sr_id) : null;
  const amount = num(input.amount);
  const note = String(input.note ?? "").trim();
  if (!shopId || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("Valid shop and positive collection amount required.");
  }

  const sb = getSupabaseClient();
  if (sb) {
    const { data: shop, error } = await sb.from("retailers").select("*").eq("id", shopId).single();
    if (error || !shop) throw new Error("Retailer not found.");
    const currentDue = num(shop.total_due);
    const applied = Math.min(amount, currentDue > 0 ? currentDue : amount);
    const today = todayISO();
    const { count } = await sb.from("due_payments").select("*", { count: "exact", head: true });
    const receiptNo = `RCP-${today.replace(/-/g, "")}-${String((count ?? 0) + 1).padStart(3, "0")}`;

    const { data: payment, error: insErr } = await sb
      .from("due_payments")
      .insert({
        receipt_no: receiptNo,
        shop_id: shopId,
        sr_id: srId,
        amount: applied,
        note,
        paid_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (insErr || !payment) throw new Error(insErr?.message ?? "Failed to record payment");

    const remainingDue = Math.max(0, currentDue - applied);
    await sb.from("retailers").update({ total_due: remainingDue }).eq("id", shopId);

    let srName: string | null = null;
    if (srId) {
      const { data: sr } = await sb.from("sales_reps").select("name").eq("id", srId).single();
      srName = sr?.name ?? null;
    }

    return {
      ...payment,
      shop_name: shop.shop_name,
      shop_phone: shop.phone,
      remaining_due: remainingDue,
      sr_name: srName,
    };
  }

  const db = getDb();
  return runInTransaction(db, () => {
    const shop = db.prepare("SELECT * FROM retailers WHERE id = ?").get(shopId) as
      | { id: number; shop_name: string; total_due: number }
      | undefined;
    if (!shop) throw new Error("Retailer not found.");

    const applied = Math.min(amount, shop.total_due > 0 ? shop.total_due : amount);
    const today = todayISO();
    const seq = db.prepare("SELECT COUNT(*) AS cnt FROM due_payments").get() as { cnt: number };
    const receiptNo = `RCP-${today.replace(/-/g, "")}-${String(seq.cnt + 1).padStart(3, "0")}`;

    const ins = db
      .prepare("INSERT INTO due_payments (receipt_no, shop_id, sr_id, amount, note, paid_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(receiptNo, shopId, srId, applied, note, new Date().toISOString());

    db.prepare("UPDATE retailers SET total_due = MAX(0, total_due - ?) WHERE id = ?").run(applied, shopId);

    return db
      .prepare(
        `SELECT dp.*, r.shop_name, r.total_due AS remaining_due, r.phone AS shop_phone, s.name AS sr_name
         FROM due_payments dp
         JOIN retailers r ON r.id = dp.shop_id
         LEFT JOIN sales_reps s ON s.id = dp.sr_id
         WHERE dp.id = ?`
      )
      .get(Number(ins.lastInsertRowid));
  });
}

export async function listSettlements() {
  const snap = await loadSnapshot();
  const srMap = new Map(snap.srs.map((s) => [s.id, s]));
  const prodMap = new Map(snap.products.map((p) => [p.id, p]));
  const challanMap = new Map(snap.challans.map((c) => [c.id, c]));

  const itemsByChallan = new Map<number, Record<string, unknown>[]>();
  for (const item of snap.challanItems) {
    const cid = num(item.challan_id);
    const p = prodMap.get(num(item.product_id));
    const list = itemsByChallan.get(cid) ?? [];
    list.push({
      ...item,
      id: num(item.id),
      challan_id: cid,
      product_id: num(item.product_id),
      bundles: num(item.bundles),
      loose_pcs: num(item.loose_pcs),
      total_pcs: num(item.total_pcs),
      unit_price: num(item.unit_price),
      line_value: num(item.line_value),
      product_name: p?.name ?? "Product",
      product_size: p?.size ?? "",
      bundle_size: p?.bundle_size ?? 1,
      bundle_price: p?.bundle_price ?? 0,
    });
    itemsByChallan.set(cid, list);
  }

  const openChallans = snap.challans
    .filter((c) => c.status === "Issued")
    .map((c) => {
      const sr = srMap.get(c.sr_id);
      const linkedInvs = snap.invoices.filter((i) => i.challan_id === c.id);
      return {
        ...c,
        sr_name: sr?.name ?? "Unknown",
        sr_route: sr?.area_route ?? "",
        logged_market_due: linkedInvs.reduce((s, i) => s + i.due_amount, 0),
        logged_cash: linkedInvs.reduce((s, i) => s + i.cash_received, 0),
        items: itemsByChallan.get(c.id) ?? [],
      };
    });

  const settlements = snap.settlements.slice(0, 50).map((st) => ({
    ...st,
    sr_name: srMap.get(st.sr_id)?.name ?? "Unknown",
    challan_no: st.challan_id ? challanMap.get(st.challan_id)?.challan_no : undefined,
  }));

  return { openChallans, settlements };
}

export async function createSettlement(input: {
  challan_id: number;
  cash_deposited: number;
  market_due: number;
  notes?: string;
  returns?: { product_id: number; bundles: number; loose_pcs: number }[];
}) {
  const challanId = num(input.challan_id);
  const cashDeposited = Math.max(0, num(input.cash_deposited));
  const marketDue = Math.max(0, num(input.market_due));
  const notes = String(input.notes ?? "").trim();
  const rawReturns = Array.isArray(input.returns) ? input.returns : [];
  if (!challanId) throw new Error("Select an open Morning Challan to settle.");

  const sb = getSupabaseClient();
  if (sb) {
    const { data: challan, error } = await sb.from("daily_challans").select("*").eq("id", challanId).single();
    if (error || !challan) throw new Error("Challan not found.");
    if (challan.status === "Settled") throw new Error("This challan is already settled.");

    const { data: allProds } = await sb.from("products").select("*");
    const prodMap = new Map((allProds ?? []).map((p) => [num(p.id), normalizeProduct(p as Record<string, unknown>)]));

    let totalReturnValue = 0;
    const preparedReturns: {
      product_id: number;
      bundles: number;
      loose_pcs: number;
      total_pcs: number;
      return_value: number;
      next_stock: number;
    }[] = [];

    for (const row of rawReturns) {
      const pid = num(row.product_id);
      const bundles = Math.max(0, Math.floor(num(row.bundles)));
      const loose = Math.max(0, Math.floor(num(row.loose_pcs)));
      if (!pid || (bundles === 0 && loose === 0)) continue;
      const prod = prodMap.get(pid);
      if (!prod) continue;
      const totalPcs = bundles * prod.bundle_size + loose;
      const returnVal = Number((bundles * prod.bundle_price + loose * prod.unit_price).toFixed(2));
      totalReturnValue += returnVal;
      preparedReturns.push({
        product_id: pid,
        bundles,
        loose_pcs: loose,
        total_pcs: totalPcs,
        return_value: returnVal,
        next_stock: prod.current_stock + totalPcs,
      });
    }

    const totalStockVal = num(challan.total_value);
    const shortage = Number(Math.max(0, totalStockVal - (cashDeposited + marketDue + totalReturnValue)).toFixed(2));

    const { data: st, error: stErr } = await sb
      .from("sr_settlements")
      .insert({
        challan_id: challanId,
        sr_id: challan.sr_id,
        date: todayISO(),
        total_stock_value: totalStockVal,
        cash_deposited: cashDeposited,
        market_due: marketDue,
        return_value: Number(totalReturnValue.toFixed(2)),
        shortage,
        notes,
      })
      .select()
      .single();
    if (stErr || !st) throw new Error(stErr?.message ?? "Failed to save settlement");

    if (preparedReturns.length > 0) {
      await sb.from("settlement_returns").insert(
        preparedReturns.map((r) => ({
          settlement_id: st.id,
          product_id: r.product_id,
          bundles: r.bundles,
          loose_pcs: r.loose_pcs,
          total_pcs: r.total_pcs,
          return_value: r.return_value,
        }))
      );
      for (const r of preparedReturns) {
        await sb.from("products").update({ current_stock: r.next_stock }).eq("id", r.product_id);
      }
    }

    await sb.from("daily_challans").update({ status: "Settled" }).eq("id", challanId);
    if (shortage > 0) {
      const { data: sr } = await sb.from("sales_reps").select("current_balance").eq("id", challan.sr_id).single();
      if (sr) {
        await sb
          .from("sales_reps")
          .update({ current_balance: num(sr.current_balance) + shortage })
          .eq("id", challan.sr_id);
      }
    }

    return st;
  }

  const db = getDb();
  return runInTransaction(db, () => {
    const challan = db.prepare("SELECT * FROM daily_challans WHERE id = ?").get(challanId) as
      | { id: number; sr_id: number; issue_date: string; total_value: number; status: string }
      | undefined;

    if (!challan) throw new Error("Challan not found.");
    if (challan.status === "Settled") throw new Error("This challan is already settled.");

    let totalReturnValue = 0;
    const preparedReturns: {
      product_id: number;
      bundles: number;
      loose_pcs: number;
      total_pcs: number;
      return_value: number;
    }[] = [];

    for (const row of rawReturns) {
      const productId = num(row.product_id);
      const bundles = Math.max(0, Math.floor(num(row.bundles)));
      const loosePcs = Math.max(0, Math.floor(num(row.loose_pcs)));
      if (!productId || (bundles === 0 && loosePcs === 0)) continue;

      const product = db.prepare("SELECT * FROM products WHERE id = ?").get(productId) as
        | { id: number; bundle_size: number; unit_price: number; bundle_price: number }
        | undefined;
      if (!product) continue;

      const totalPcs = bundles * product.bundle_size + loosePcs;
      const returnVal = Number((bundles * product.bundle_price + loosePcs * product.unit_price).toFixed(2));
      totalReturnValue += returnVal;
      preparedReturns.push({ product_id: product.id, bundles, loose_pcs: loosePcs, total_pcs: totalPcs, return_value: returnVal });
    }

    const totalAccounted = cashDeposited + marketDue + totalReturnValue;
    const shortage = Number(Math.max(0, challan.total_value - totalAccounted).toFixed(2));
    const settlementDate = todayISO();

    const insertSt = db
      .prepare(
        `INSERT INTO sr_settlements (challan_id, sr_id, date, total_stock_value, cash_deposited, market_due, return_value, shortage, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(challanId, challan.sr_id, settlementDate, challan.total_value, cashDeposited, marketDue, Number(totalReturnValue.toFixed(2)), shortage, notes);

    const settlementId = Number(insertSt.lastInsertRowid);
    const insertReturn = db.prepare(
      `INSERT INTO settlement_returns (settlement_id, product_id, bundles, loose_pcs, total_pcs, return_value)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const restoreStock = db.prepare("UPDATE products SET current_stock = current_stock + ? WHERE id = ?");

    for (const ret of preparedReturns) {
      insertReturn.run(settlementId, ret.product_id, ret.bundles, ret.loose_pcs, ret.total_pcs, ret.return_value);
      restoreStock.run(ret.total_pcs, ret.product_id);
    }

    db.prepare("UPDATE daily_challans SET status = 'Settled' WHERE id = ?").run(challanId);

    if (shortage > 0) {
      db.prepare("UPDATE sales_reps SET current_balance = current_balance + ? WHERE id = ?").run(shortage, challan.sr_id);
    }

    return db
      .prepare(
        `SELECT st.*, s.name AS sr_name, c.challan_no
         FROM sr_settlements st
         JOIN sales_reps s ON s.id = st.sr_id
         LEFT JOIN daily_challans c ON c.id = st.challan_id
         WHERE st.id = ?`
      )
      .get(settlementId);
  });
}

export async function getMonthlyReport(month: string) {
  const snap = await loadSnapshot();
  const prodMap = new Map(snap.products.map((p) => [p.id, p]));

  const monthInvoices = snap.invoices.filter((i) => i.date.slice(0, 7) === month);
  const monthPayments = snap.payments.filter((p) => p.paid_at.slice(0, 7) === month);
  const monthSettlements = snap.settlements.filter((s) => s.date.slice(0, 7) === month);

  const itemsByInvoice = new Map<number, InvoiceItem[]>();
  for (const item of snap.invoiceItems) {
    const list = itemsByInvoice.get(item.invoice_id) ?? [];
    list.push(item);
    itemsByInvoice.set(item.invoice_id, list);
  }

  const calcInvoiceCogs = (invId: number) => {
    const items = itemsByInvoice.get(invId) ?? [];
    return items.reduce((s, it) => {
      const unitCost = it.unit_cost && it.unit_cost > 0 ? it.unit_cost : prodMap.get(it.product_id)?.cost_price ?? 0;
      return s + it.total_pcs * unitCost;
    }, 0);
  };

  let totalCogs = 0;
  const dailyMap = new Map<string, DailyBreakdownRow>();
  const ensureDay = (date: string) => {
    let row = dailyMap.get(date);
    if (!row) {
      row = {
        date,
        invoice_count: 0,
        gross_sales: 0,
        discount: 0,
        net_sales: 0,
        cash_from_sales: 0,
        due_collected: 0,
        new_due: 0,
        cogs: 0,
        gross_profit: 0,
        shortage: 0,
      };
      dailyMap.set(date, row);
    }
    return row;
  };

  for (const inv of monthInvoices) {
    const day = inv.date.slice(0, 10);
    const cogs = calcInvoiceCogs(inv.id);
    totalCogs += cogs;
    const row = ensureDay(day);
    row.invoice_count += 1;
    row.gross_sales += inv.subtotal;
    row.discount += inv.discount;
    row.net_sales += inv.total_bill;
    row.cash_from_sales += inv.cash_received;
    row.new_due += inv.due_amount;
    row.cogs += cogs;
    row.gross_profit = row.net_sales - row.cogs;
  }

  for (const pay of monthPayments) {
    const day = pay.paid_at.slice(0, 10);
    ensureDay(day).due_collected += pay.amount;
  }

  for (const st of monthSettlements) {
    const day = st.date.slice(0, 10);
    ensureDay(day).shortage += st.shortage;
  }

  const dailyBreakdown = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  const netSales = monthInvoices.reduce((s, i) => s + i.total_bill, 0);
  const totalShortage = monthSettlements.reduce((s, st) => s + st.shortage, 0);
  const grossProfit = Number((netSales - totalCogs).toFixed(2));
  const netProfit = Number((grossProfit - totalShortage).toFixed(2));

  const srPerformance = snap.srs
    .map((sr) => {
      const srInvs = monthInvoices.filter((i) => i.sr_id === sr.id);
      const srPays = monthPayments.filter((p) => p.sr_id === sr.id);
      const srSets = monthSettlements.filter((st) => st.sr_id === sr.id);
      return {
        id: sr.id,
        name: sr.name,
        area_route: sr.area_route,
        status: sr.status,
        current_balance: sr.current_balance,
        total_sales: srInvs.reduce((s, i) => s + i.total_bill, 0),
        cash_collected:
          srInvs.reduce((s, i) => s + i.cash_received, 0) + srPays.reduce((s, p) => s + p.amount, 0),
        total_shortage: srSets.reduce((s, st) => s + st.shortage, 0),
      };
    })
    .sort((a, b) => b.cash_collected - a.cash_collected || b.total_sales - a.total_sales);

  return {
    mode: getSupabaseClient() ? "supabase" : "sqlite",
    month,
    settings: snap.settings,
    monthlySales: {
      invoice_count: monthInvoices.length,
      gross_sales: monthInvoices.reduce((s, i) => s + i.subtotal, 0),
      total_discount: monthInvoices.reduce((s, i) => s + i.discount, 0),
      net_sales: netSales,
      cash_from_sales: monthInvoices.reduce((s, i) => s + i.cash_received, 0),
      new_credit_due: monthInvoices.reduce((s, i) => s + i.due_amount, 0),
      due_collected: monthPayments.reduce((s, p) => s + p.amount, 0),
      total_cogs: Number(totalCogs.toFixed(2)),
      gross_profit: grossProfit,
      net_profit: netProfit,
    },
    monthlySettlements: {
      count: monthSettlements.length,
      total_issued: monthSettlements.reduce((s, st) => s + st.total_stock_value, 0),
      total_cash_deposited: monthSettlements.reduce((s, st) => s + st.cash_deposited, 0),
      total_returned: monthSettlements.reduce((s, st) => s + st.return_value, 0),
      total_shortage: totalShortage,
    },
    dailyBreakdown,
    inventory: snap.products,
    retailers: snap.retailers,
    srPerformance,
  };
}

export async function updateBusinessSettings(input: Partial<BusinessSettings>) {
  const allowed: (keyof BusinessSettings)[] = [
    "company_name",
    "tagline",
    "phone",
    "address",
    "currency",
    "sheets_webhook_url",
  ];
  const sb = getSupabaseClient();
  if (sb) {
    for (const key of allowed) {
      if (input[key] !== undefined) {
        await sb.from("settings").upsert({ key, value: String(input[key]).trim() }, { onConflict: "key" });
      }
    }
    const { data } = await sb.from("settings").select("key, value");
    return normalizeSettings((data ?? []) as { key: string; value: string }[]);
  }
  const db = getDb();
  const stmt = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
  for (const key of allowed) {
    if (input[key] !== undefined) stmt.run(key, String(input[key]).trim());
  }
  return normalizeSettings(db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[]);
}
