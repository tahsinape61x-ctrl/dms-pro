"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Plus, Banknote, AlertTriangle, Printer, Copy, Check, X, History } from "lucide-react";
import { formatCurrency, formatShortDate } from "@/lib/format";
import type { DuePayment, Retailer, SalesRep } from "@/lib/types";

interface CreditInvoiceRow {
  id: number;
  invoice_no: string;
  shop_id: number;
  total_bill: number;
  cash_received: number;
  due_amount: number;
  date: string;
  sr_name: string;
}

export default function RetailersDueLedgerPage() {
  const [retailers, setRetailers] = useState<Retailer[]>([]);
  const [srs, setSrs] = useState<SalesRep[]>([]);
  const [payments, setPayments] = useState<DuePayment[]>([]);
  const [creditInvoices, setCreditInvoices] = useState<CreditInvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [shopForm, setShopForm] = useState({
    shop_name: "",
    owner: "",
    phone: "",
    address: "",
    total_due: "0",
    credit_limit: "25000",
  });

  const [collectShop, setCollectShop] = useState<Retailer | null>(null);
  const [collectSrId, setCollectSrId] = useState<string>("");
  const [collectAmount, setCollectAmount] = useState("");
  const [collectNote, setCollectNote] = useState("");
  const [saving, setSaving] = useState(false);

  const [receipt, setReceipt] = useState<(DuePayment & { remaining_due?: number; shop_phone?: string }) | null>(null);
  const [copied, setCopied] = useState(false);

  const [ledgerShop, setLedgerShop] = useState<Retailer | null>(null);

  const loadData = async () => {
    const [rRes, sRes] = await Promise.all([
      fetch("/api/retailers").then((r) => r.json()),
      fetch("/api/srs").then((r) => r.json()),
    ]);
    setRetailers(rRes.retailers ?? []);
    setPayments(rRes.payments ?? []);
    setCreditInvoices(rRes.creditInvoices ?? []);
    const sList: SalesRep[] = sRes.srs ?? [];
    setSrs(sList);
    if (sList.length > 0 && !collectSrId) {
      setCollectSrId(String(sList[0].id));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/retailers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...shopForm,
        total_due: Number(shopForm.total_due),
        credit_limit: Number(shopForm.credit_limit),
      }),
    });
    setSaving(false);
    if (res.ok) {
      setAddOpen(false);
      setShopForm({ shop_name: "", owner: "", phone: "", address: "", total_due: "0", credit_limit: "25000" });
      await loadData();
    }
  };

  const handleCollectDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectShop) return;
    setSaving(true);
    const res = await fetch("/api/retailers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "collect_due",
        shop_id: collectShop.id,
        sr_id: collectSrId ? Number(collectSrId) : null,
        amount: Number(collectAmount),
        note: collectNote,
      }),
    });
    const json = await res.json();
    setSaving(false);
    if (res.ok) {
      setCollectShop(null);
      setCollectAmount("");
      setCollectNote("");
      setReceipt(json.payment);
      await loadData();
    } else {
      alert(json.error || "Failed to record due collection");
    }
  };

  const copySms = (p: DuePayment & { remaining_due?: number }) => {
    const text = `Payment Receipt ${p.receipt_no}\nShop: ${p.shop_name}\nPaid: ${formatCurrency(p.amount)}\nRemaining Due: ${formatCurrency(p.remaining_due ?? 0)}\nThank you!`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalMarketDue = retailers.reduce((s, r) => s + r.total_due, 0);
  const overLimitShops = retailers.filter((r) => r.total_due > r.credit_limit).length;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-blue-600" />
            Retailer Due Ledger (Khata)
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track shop-wise credit balances, credit limit warnings, and issue cash collection receipts.
          </p>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Add Retailer Shop
        </button>
      </div>

      {/* Summary */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Market Due</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{formatCurrency(totalMarketDue)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Registered Shops</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{retailers.length}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Credit Limit Alerts</div>
          <div className={`text-2xl font-bold mt-1 ${overLimitShops > 0 ? "text-rose-600" : "text-emerald-600"}`}>
            {overLimitShops} Over Limit
          </div>
        </div>
      </div>

      {/* Retailer Ledger Table */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Shop & Owner</th>
                <th className="px-4 py-3">Contact & Address</th>
                <th className="px-4 py-3">Credit Utilization</th>
                <th className="px-4 py-3 text-right">Current Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    Loading retailer ledger...
                  </td>
                </tr>
              ) : (
                retailers.map((shop) => {
                  const ratio = shop.credit_limit > 0 ? (shop.total_due / shop.credit_limit) * 100 : 0;
                  const isOver = shop.total_due > shop.credit_limit;
                  const isNear = !isOver && ratio >= 80;
                  return (
                    <tr key={shop.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{shop.shop_name}</div>
                        <div className="text-xs text-slate-500">Owner: {shop.owner}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{shop.phone}</div>
                        <div>{shop.address}</div>
                      </td>
                      <td className="px-4 py-3 w-56">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="text-slate-500">Limit: {formatCurrency(shop.credit_limit)}</span>
                          {isOver ? (
                            <span className="inline-flex items-center gap-0.5 text-rose-700 font-bold">
                              <AlertTriangle className="h-3 w-3" /> Over Limit
                            </span>
                          ) : isNear ? (
                            <span className="text-amber-700 font-semibold">{Math.round(ratio)}%</span>
                          ) : (
                            <span className="text-emerald-700 font-semibold">{Math.round(ratio)}%</span>
                          )}
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isOver ? "bg-rose-500" : isNear ? "bg-amber-500" : "bg-emerald-500"
                            }`}
                            style={{ width: `${Math.min(100, ratio)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`text-base font-bold ${
                            shop.total_due > 0 ? (isOver ? "text-rose-600" : "text-amber-600") : "text-emerald-600"
                          }`}
                        >
                          {formatCurrency(shop.total_due)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setLedgerShop(shop)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700"
                          >
                            <History className="h-3.5 w-3.5" /> History
                          </button>
                          <button
                            disabled={shop.total_due <= 0}
                            onClick={() => {
                              setCollectShop(shop);
                              setCollectAmount(String(shop.total_due));
                              setCollectNote("");
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40"
                          >
                            <Banknote className="h-3.5 w-3.5" /> Collect
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Cash Collection Receipts */}
      <section className="no-print bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-3">
        <h2 className="font-bold text-slate-900">Recent Due Collection Receipts</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {payments.slice(0, 6).map((p) => (
            <div key={p.id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-900">{p.receipt_no}</div>
                <div className="text-xs text-slate-600">{p.shop_name}</div>
                <div className="text-[11px] text-slate-400">
                  {formatShortDate(p.paid_at)} {p.sr_name ? `• via ${p.sr_name}` : ""}
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-emerald-700">{formatCurrency(p.amount)}</div>
                <button
                  onClick={() => {
                    const shop = retailers.find((r) => r.id === p.shop_id);
                    setReceipt({ ...p, remaining_due: shop?.total_due ?? 0, shop_phone: shop?.phone });
                  }}
                  className="text-[11px] font-semibold text-blue-600 hover:underline"
                >
                  Receipt
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Collect Due Modal */}
      {collectShop && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Collect Cash Due</h2>
              <button onClick={() => setCollectShop(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-xs bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-900">
              Shop: <strong>{collectShop.shop_name}</strong> • Outstanding Due:{" "}
              <strong>{formatCurrency(collectShop.total_due)}</strong>
            </div>
            <form onSubmit={handleCollectDue} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Collected By (SR)</label>
                <select
                  value={collectSrId}
                  onChange={(e) => setCollectSrId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Direct Office / Counter</option>
                  {srs.map((sr) => (
                    <option key={sr.id} value={sr.id}>
                      {sr.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Amount Received (৳) *</label>
                <input
                  type="number"
                  min="1"
                  max={collectShop.total_due}
                  required
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-emerald-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Note</label>
                <input
                  value={collectNote}
                  onChange={(e) => setCollectNote(e.target.value)}
                  placeholder="Optional reference..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCollectShop(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  {saving ? "Recording..." : "Save & Generate Receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shop Ledger History Modal */}
      {ledgerShop && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-lg text-slate-900">{ledgerShop.shop_name} — Ledger History</h3>
                <p className="text-xs text-slate-500">
                  Owner: {ledgerShop.owner} • Current Due: {formatCurrency(ledgerShop.total_due)}
                </p>
              </div>
              <button onClick={() => setLedgerShop(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Invoices</h4>
                <div className="border rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        <th className="px-3 py-2">Invoice</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2 text-right">Bill</th>
                        <th className="px-3 py-2 text-right">Paid</th>
                        <th className="px-3 py-2 text-right">Due Added</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {creditInvoices
                        .filter((inv) => inv.shop_id === ledgerShop.id)
                        .map((inv) => (
                          <tr key={inv.id}>
                            <td className="px-3 py-2 font-semibold">{inv.invoice_no}</td>
                            <td className="px-3 py-2">{formatShortDate(inv.date)}</td>
                            <td className="px-3 py-2 text-right">{formatCurrency(inv.total_bill)}</td>
                            <td className="px-3 py-2 text-right text-emerald-700">
                              {formatCurrency(inv.cash_received)}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-amber-700">
                              {formatCurrency(inv.due_amount)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Due Payments</h4>
                <div className="border rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        <th className="px-3 py-2">Receipt</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Collected By</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {payments
                        .filter((p) => p.shop_id === ledgerShop.id)
                        .map((p) => (
                          <tr key={p.id}>
                            <td className="px-3 py-2 font-semibold">{p.receipt_no}</td>
                            <td className="px-3 py-2">{formatShortDate(p.paid_at)}</td>
                            <td className="px-3 py-2">{p.sr_name || "Office"}</td>
                            <td className="px-3 py-2 text-right font-bold text-emerald-700">
                              {formatCurrency(p.amount)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Collection Receipt Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="no-print flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900">Cash Collection Receipt</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => copySms(receipt)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Digital SMS"}
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button onClick={() => setReceipt(null)} className="p-1 rounded-lg hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="text-center border-b border-dashed pb-3">
                <div className="text-base font-bold">CASH COLLECTION RECEIPT</div>
                <div>{receipt.receipt_no}</div>
                <div className="text-slate-500">{formatShortDate(receipt.paid_at)}</div>
              </div>
              <div className="space-y-1">
                <div>
                  <strong>Shop:</strong> {receipt.shop_name}
                </div>
                {receipt.sr_name && (
                  <div>
                    <strong>Collected By:</strong> {receipt.sr_name}
                  </div>
                )}
                {receipt.note && (
                  <div>
                    <strong>Note:</strong> {receipt.note}
                  </div>
                )}
              </div>
              <div className="border-t border-b border-dashed py-3 space-y-1 text-sm">
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Cash Received:</span>
                  <span>{formatCurrency(receipt.amount)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Remaining Shop Due:</span>
                  <span>{formatCurrency(receipt.remaining_due ?? 0)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Retailer Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Add Retailer Shop</h2>
              <button onClick={() => setAddOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddShop} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Shop Name *</label>
                <input
                  required
                  value={shopForm.shop_name}
                  onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Owner Name *</label>
                  <input
                    required
                    value={shopForm.owner}
                    onChange={(e) => setShopForm({ ...shopForm, owner: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Phone *</label>
                  <input
                    required
                    value={shopForm.phone}
                    onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
                <input
                  value={shopForm.address}
                  onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Opening Due (৳)</label>
                  <input
                    type="number"
                    min="0"
                    value={shopForm.total_due}
                    onChange={(e) => setShopForm({ ...shopForm, total_due: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Credit Limit (৳)</label>
                  <input
                    type="number"
                    min="0"
                    value={shopForm.credit_limit}
                    onChange={(e) => setShopForm({ ...shopForm, credit_limit: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
                >
                  Save Shop
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
