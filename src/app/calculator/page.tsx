"use client";

import React, { useEffect, useState } from "react";
import { Calculator, Plus, Trash2, Printer, AlertTriangle, Copy, Check, X, Receipt } from "lucide-react";
import { formatCurrency, formatShortDate, pcsToBundleText } from "@/lib/format";
import type { DailyChallan, Invoice, Product, Retailer, SalesRep } from "@/lib/types";

interface CartLine {
  key: string;
  product_id: number;
  bundles: number;
  loose_pcs: number;
}

export default function CalculatorAndMemoPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [srs, setSrs] = useState<SalesRep[]>([]);
  const [retailers, setRetailers] = useState<Retailer[]>([]);
  const [challans, setChallans] = useState<DailyChallan[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  // Converter tool state
  const [convProdId, setConvProdId] = useState<number>(0);
  const [convBundles, setConvBundles] = useState("1");
  const [convPcs, setConvPcs] = useState("12");

  // Memo Builder state
  const [srId, setSrId] = useState<number>(0);
  const [challanId, setChallanId] = useState<string>("");
  const [shopId, setShopId] = useState<string>("");
  const [deductGodown, setDeductGodown] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [addProdId, setAddProdId] = useState<number>(0);
  const [addBundles, setAddBundles] = useState("1");
  const [addLoose, setAddLoose] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [cashReceived, setCashReceived] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Print Memo Modal
  const [activeMemo, setActiveMemo] = useState<Invoice | null>(null);
  const [copied, setCopied] = useState(false);

  const loadData = async () => {
    const [pRes, sRes, rRes, cRes, iRes] = await Promise.all([
      fetch("/api/products").then((r) => r.json()),
      fetch("/api/srs").then((r) => r.json()),
      fetch("/api/retailers").then((r) => r.json()),
      fetch("/api/challans").then((r) => r.json()),
      fetch("/api/invoices").then((r) => r.json()),
    ]);
    const pList: Product[] = pRes.products ?? [];
    const sList: SalesRep[] = sRes.srs ?? [];
    setProducts(pList);
    setSrs(sList);
    setRetailers(rRes.retailers ?? []);
    setChallans((cRes.challans ?? []).filter((c: DailyChallan) => c.status === "Issued"));
    setInvoices(iRes.invoices ?? []);

    if (pList.length > 0 && convProdId === 0) {
      setConvProdId(pList[0].id);
      setConvPcs(String(pList[0].bundle_size));
      setAddProdId(pList[0].id);
    }
    if (sList.length > 0 && srId === 0) {
      const act = sList.find((s) => s.status === "Active") ?? sList[0];
      setSrId(act.id);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const convProduct = products.find((p) => p.id === convProdId);

  const addToCart = () => {
    const prod = products.find((p) => p.id === addProdId);
    if (!prod) return;
    const bundles = Math.max(0, Math.floor(Number(addBundles) || 0));
    const loose = Math.max(0, Math.floor(Number(addLoose) || 0));
    if (bundles === 0 && loose === 0) return;

    setCart((prev) => [
      ...prev,
      {
        key: `${prod.id}-${Date.now()}-${Math.random()}`,
        product_id: prod.id,
        bundles,
        loose_pcs: loose,
      },
    ]);
    setAddBundles("1");
    setAddLoose("0");
  };

  const subtotal = cart.reduce((sum, line) => {
    const prod = products.find((p) => p.id === line.product_id);
    if (!prod) return sum;
    return sum + line.bundles * prod.bundle_price + line.loose_pcs * prod.unit_price;
  }, 0);

  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const netBill = Math.max(0, subtotal - safeDiscount);
  const cashVal = cashReceived === "" ? netBill : Math.min(netBill, Math.max(0, Number(cashReceived) || 0));
  const dueVal = Math.max(0, netBill - cashVal);

  const selectedShop = retailers.find((r) => r.id === Number(shopId));
  const projectedDue = selectedShop ? selectedShop.total_due + dueVal : 0;
  const exceedsCreditLimit = selectedShop ? projectedDue > selectedShop.credit_limit : false;

  const handleGenerateMemo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (cart.length === 0) {
      setError("Add at least one item to generate a digital memo.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sr_id: srId,
          challan_id: challanId ? Number(challanId) : null,
          shop_id: shopId ? Number(shopId) : null,
          discount: safeDiscount,
          cash_received: cashVal,
          deduct_from_godown: deductGodown,
          items: cart.map((c) => ({
            product_id: c.product_id,
            bundles: c.bundles,
            loose_pcs: c.loose_pcs,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate memo");

      setCart([]);
      setDiscount("0");
      setCashReceived("");
      setActiveMemo(json.invoice);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save invoice");
    } finally {
      setSubmitting(false);
    }
  };

  const copySmsSummary = (inv: Invoice) => {
    const msg = `Invoice ${inv.invoice_no}\nShop: ${inv.shop_name || "Cash Customer"}\nTotal Bill: ${formatCurrency(inv.total_bill)}\nCash Paid: ${formatCurrency(inv.cash_received)}\nNew Due: ${formatCurrency(inv.due_amount)}\nSR: ${inv.sr_name}`;
    navigator.clipboard.writeText(msg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Calculator className="h-6 w-6 text-blue-600" />
          Smart Bundle Calculator & Digital Memo
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Convert bundles to pieces automatically, apply discounts, check retailer credit limits, and print memos.
        </p>
      </div>

      {/* Instant Bi-Directional Bundle ↔ Piece Converter */}
      <section className="no-print bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 rounded-2xl p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-sky-800 mb-3">
          Instant Bundle ↔ Piece Converter
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Product</label>
            <select
              value={convProdId}
              onChange={(e) => {
                const pid = Number(e.target.value);
                setConvProdId(pid);
                const p = products.find((item) => item.id === pid);
                if (p) setConvPcs(String(Math.round((Number(convBundles) || 1) * p.bundle_size)));
              }}
              className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.bundle_size} pcs/bdl)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Bundles</label>
            <input
              type="number"
              min="0"
              step="0.25"
              value={convBundles}
              onChange={(e) => {
                setConvBundles(e.target.value);
                if (convProduct) {
                  setConvPcs(String(Math.round((Number(e.target.value) || 0) * convProduct.bundle_size)));
                }
              }}
              className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Pieces</label>
            <input
              type="number"
              min="0"
              value={convPcs}
              onChange={(e) => {
                setConvPcs(e.target.value);
                if (convProduct) {
                  setConvBundles(((Number(e.target.value) || 0) / convProduct.bundle_size).toFixed(2).replace(/\.00$/, ""));
                }
              }}
              className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm font-bold"
            />
          </div>
        </div>
        {convProduct && (
          <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
            <span>
              Exact Pack: <span className="text-blue-700">{pcsToBundleText(Number(convPcs) || 0, convProduct.bundle_size)}</span>
            </span>
            <span>
              Total Value:{" "}
              <span className="text-emerald-700">
                {formatCurrency((Number(convPcs) || 0) * convProduct.unit_price)}
              </span>
            </span>
            <span>
              MRP Total:{" "}
              <span className="text-slate-600">
                {formatCurrency((Number(convPcs) || 0) * convProduct.mrp)}
              </span>
            </span>
          </div>
        )}
      </section>

      {/* Main Memo Builder + Recent Memos */}
      <div className="no-print grid grid-cols-1 xl:grid-cols-5 gap-6">
        <section className="xl:col-span-3 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="font-bold text-slate-900">Create Digital Invoice / Memo</h2>
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Sales Rep (SR)</label>
              <select
                value={srId}
                onChange={(e) => setSrId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {srs.map((sr) => (
                  <option key={sr.id} value={sr.id}>
                    {sr.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Active Morning Challan</label>
              <select
                value={challanId}
                onChange={(e) => setChallanId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">None / Direct Counter Sale</option>
                {challans.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.challan_no} ({c.sr_name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Retailer Shop</label>
              <select
                value={shopId}
                onChange={(e) => setShopId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Walk-in Cash Sale</option>
                {retailers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.shop_name} (Due: {formatCurrency(r.total_due)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedShop && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center justify-between border ${
                exceedsCreditLimit
                  ? "bg-rose-50 border-rose-200 text-rose-800"
                  : "bg-slate-50 border-slate-200 text-slate-700"
              }`}
            >
              <div>
                <span className="font-semibold">{selectedShop.shop_name}</span> • Current Due:{" "}
                <span className="font-bold">{formatCurrency(selectedShop.total_due)}</span> / Limit:{" "}
                <span className="font-bold">{formatCurrency(selectedShop.credit_limit)}</span>
              </div>
              {exceedsCreditLimit && (
                <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Exceeds Credit Limit!
                </span>
              )}
            </div>
          )}

          {/* Add Line Item */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-600 mb-1">Add Product</label>
              <select
                value={addProdId}
                onChange={(e) => setAddProdId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCurrency(p.bundle_price)}/bdl ({p.bundle_size} pcs)
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Bundles</label>
              <input
                type="number"
                min="0"
                value={addBundles}
                onChange={(e) => setAddBundles(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm font-semibold text-center"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Loose Pcs</label>
              <input
                type="number"
                min="0"
                value={addLoose}
                onChange={(e) => setAddLoose(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm font-semibold text-center"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={addToCart}
                className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
              >
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
          </div>

          {/* Cart Items */}
          {cart.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-right">Total Pcs</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    <th className="px-3 py-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.map((line) => {
                    const prod = products.find((p) => p.id === line.product_id);
                    if (!prod) return null;
                    const pcs = line.bundles * prod.bundle_size + line.loose_pcs;
                    const amt = line.bundles * prod.bundle_price + line.loose_pcs * prod.unit_price;
                    return (
                      <tr key={line.key}>
                        <td className="px-3 py-2 font-semibold text-slate-800">{prod.name}</td>
                        <td className="px-3 py-2 text-center">
                          {line.bundles} bdl {line.loose_pcs > 0 ? `+ ${line.loose_pcs} pcs` : ""}
                        </td>
                        <td className="px-3 py-2 text-right">{pcs}</td>
                        <td className="px-3 py-2 text-right font-bold">{formatCurrency(amt)}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setCart(cart.filter((c) => c.key !== line.key))}
                            className="text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Billing Totals */}
          <form onSubmit={handleGenerateMemo} className="space-y-3 pt-2 border-t border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Net Discount (৳)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Cash Received (leave blank = full)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder={String(netBill)}
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-700"
                />
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex flex-col justify-center">
                <div className="text-[11px] text-slate-500">Net Bill / New Due</div>
                <div className="font-bold text-sm text-slate-900">
                  {formatCurrency(netBill)}{" "}
                  {dueVal > 0 && <span className="text-amber-600">({formatCurrency(dueVal)} due)</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductGodown}
                  onChange={(e) => setDeductGodown(e.target.checked)}
                  className="rounded"
                />
                Deduct directly from Godown Stock (check only for direct counter sales without Morning Challan)
              </label>
              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
              >
                {submitting ? "Generating..." : "Generate Digital Memo"}
              </button>
            </div>
          </form>
        </section>

        {/* Recent Invoices */}
        <section className="xl:col-span-2 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Receipt className="h-4 w-4 text-blue-600" />
            Recent Digital Memos
          </h2>
          <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 transition space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">{inv.invoice_no}</span>
                  <span className="text-[11px] text-slate-500">{formatShortDate(inv.date)}</span>
                </div>
                <div className="text-xs font-medium text-slate-700">
                  {inv.shop_name || "Walk-in Cash Sale"} • SR: {inv.sr_name}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                  <span>
                    Bill: <strong>{formatCurrency(inv.total_bill)}</strong> • Due:{" "}
                    <strong className={inv.due_amount > 0 ? "text-amber-600" : "text-emerald-700"}>
                      {formatCurrency(inv.due_amount)}
                    </strong>
                  </span>
                  <button
                    onClick={() => setActiveMemo(inv)}
                    className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                  >
                    <Printer className="h-3.5 w-3.5" /> Memo
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Printable Digital Memo Modal */}
      {activeMemo && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="no-print flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900">Digital Sales Memo</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => copySmsSummary(activeMemo)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "SMS Text"}
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button onClick={() => setActiveMemo(null)} className="p-1 rounded-lg hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <div className="font-bold text-base">DIGITAL SALES MEMO</div>
                <div>{activeMemo.invoice_no}</div>
                <div className="text-slate-500">{formatShortDate(activeMemo.date)}</div>
              </div>

              <div className="space-y-0.5">
                <div>
                  <strong>Shop:</strong> {activeMemo.shop_name || "Walk-in Customer"}
                </div>
                {activeMemo.shop_phone && (
                  <div>
                    <strong>Phone:</strong> {activeMemo.shop_phone}
                  </div>
                )}
                <div>
                  <strong>Sales Rep:</strong> {activeMemo.sr_name}
                </div>
              </div>

              <table className="w-full border-t border-b border-dashed border-slate-300 py-2">
                <thead>
                  <tr className="text-left border-b border-slate-200">
                    <th className="py-1.5">Item</th>
                    <th className="py-1.5 text-center">Qty</th>
                    <th className="py-1.5 text-right">Amt</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeMemo.items ?? []).map((it) => (
                    <tr key={it.id}>
                      <td className="py-1">{it.product_name}</td>
                      <td className="py-1 text-center">
                        {it.bundles}b{it.loose_pcs > 0 ? `+${it.loose_pcs}p` : ""}
                      </td>
                      <td className="py-1 text-right">{formatCurrency(it.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-1 text-right">
                <div>Subtotal: {formatCurrency(activeMemo.subtotal)}</div>
                {activeMemo.discount > 0 && <div>Discount: -{formatCurrency(activeMemo.discount)}</div>}
                <div className="text-sm font-bold">Net Total: {formatCurrency(activeMemo.total_bill)}</div>
                <div className="text-emerald-700">Cash Paid: {formatCurrency(activeMemo.cash_received)}</div>
                <div className="text-amber-700 font-bold">Due Added: {formatCurrency(activeMemo.due_amount)}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
