"use client";

import React, { useEffect, useState } from "react";
import { Users, ClipboardList, Plus, Printer, CheckCircle2, Clock, X, ShieldAlert } from "lucide-react";
import { formatCurrency, pcsToBundleText, todayISO } from "@/lib/format";
import type { DailyChallan, Product, SalesRep } from "@/lib/types";

interface SrWithStats extends SalesRep {
  challan_count: number;
  total_issued_value: number;
  total_sales: number;
  total_cash_collected: number;
}

export default function SrsAndChallansPage() {
  const [srs, setSrs] = useState<SrWithStats[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [challans, setChallans] = useState<DailyChallan[]>([]);
  const [tab, setTab] = useState<"challan" | "srs">("challan");
  const [loading, setLoading] = useState(true);

  // Issue Morning Challan state
  const [selectedSrId, setSelectedSrId] = useState<number>(0);
  const [issueDate, setIssueDate] = useState(todayISO());
  const [quantities, setQuantities] = useState<Record<number, { bundles: string; loose: string }>>({});
  const [challanError, setChallanError] = useState("");
  const [challanSuccess, setChallanSuccess] = useState("");
  const [issuing, setIssuing] = useState(false);

  // Printable Challan modal
  const [previewChallan, setPreviewChallan] = useState<DailyChallan | null>(null);

  // Add SR Modal
  const [srModalOpen, setSrModalOpen] = useState(false);
  const [srForm, setSrForm] = useState({ name: "", phone: "", area_route: "" });

  const loadAll = async () => {
    const [srRes, prodRes, chRes] = await Promise.all([
      fetch("/api/srs").then((r) => r.json()),
      fetch("/api/products").then((r) => r.json()),
      fetch("/api/challans").then((r) => r.json()),
    ]);
    const srList: SrWithStats[] = srRes.srs ?? [];
    setSrs(srList);
    setProducts(prodRes.products ?? []);
    setChallans(chRes.challans ?? []);
    if (srList.length > 0 && selectedSrId === 0) {
      const firstActive = srList.find((s) => s.status === "Active") ?? srList[0];
      setSelectedSrId(firstActive.id);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateQty = (prodId: number, field: "bundles" | "loose", value: string) => {
    setQuantities((prev) => ({
      ...prev,
      [prodId]: {
        bundles: field === "bundles" ? value : prev[prodId]?.bundles ?? "",
        loose: field === "loose" ? value : prev[prodId]?.loose ?? "",
      },
    }));
  };

  const issueLines = products
    .map((p) => {
      const q = quantities[p.id];
      const bundles = Math.max(0, Math.floor(Number(q?.bundles || 0)));
      const loose = Math.max(0, Math.floor(Number(q?.loose || 0)));
      const totalPcs = bundles * p.bundle_size + loose;
      const lineValue = bundles * p.bundle_price + loose * p.unit_price;
      return { product: p, bundles, loose, totalPcs, lineValue };
    })
    .filter((l) => l.totalPcs > 0);

  const totalChallanValue = issueLines.reduce((s, l) => s + l.lineValue, 0);

  const handleIssueStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setChallanError("");
    setChallanSuccess("");
    if (!selectedSrId || issueLines.length === 0) {
      setChallanError("Select an SR and enter bundle or piece quantities for at least one product.");
      return;
    }
    setIssuing(true);
    try {
      const res = await fetch("/api/challans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sr_id: selectedSrId,
          issue_date: issueDate,
          items: issueLines.map((l) => ({
            product_id: l.product.id,
            bundles: l.bundles,
            loose_pcs: l.loose,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to issue stock");
      setQuantities({});
      setChallanSuccess(`Digital Challan ${json.challan.challan_no} issued & godown stock updated!`);
      await loadAll();
    } catch (err) {
      setChallanError(err instanceof Error ? err.message : "Failed to issue challan");
    } finally {
      setIssuing(false);
    }
  };

  const handleAddSr = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/srs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(srForm),
    });
    if (res.ok) {
      setSrModalOpen(false);
      setSrForm({ name: "", phone: "", area_route: "" });
      await loadAll();
    }
  };

  const toggleSrStatus = async (sr: SrWithStats) => {
    await fetch("/api/srs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: sr.id, status: sr.status === "Active" ? "Inactive" : "Active" }),
    });
    await loadAll();
  };

  const clearSrLiability = async (sr: SrWithStats) => {
    const amt = prompt(`Settle shortage balance for ${sr.name} (Current: ৳${sr.current_balance}):`, String(sr.current_balance));
    if (!amt) return;
    await fetch("/api/srs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: sr.id, action: "settle_liability", amount: Number(amt) }),
    });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-6 w-6 text-blue-600" />
            SR Management & Morning Challan
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Assign routes, issue morning stock out of godown, and track SR performance.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
            <button
              onClick={() => setTab("challan")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === "challan" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Morning Challan (Stock-Out)
            </button>
            <button
              onClick={() => setTab("srs")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === "srs" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              SR Profiles ({srs.length})
            </button>
          </div>
          <button
            onClick={() => setSrModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add SR
          </button>
        </div>
      </div>

      {tab === "challan" ? (
        <div className="no-print grid grid-cols-1 xl:grid-cols-5 gap-6">
          {/* Issue Stock Form */}
          <section className="xl:col-span-3 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-blue-600" />
                Issue Morning Stock (8:00 – 9:00 AM)
              </h2>
              <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
                Auto-Deducts Godown
              </span>
            </div>

            {challanError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {challanError}
              </div>
            )}
            {challanSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                {challanSuccess}
              </div>
            )}

            <form onSubmit={handleIssueStock} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Select Sales Rep (SR)</label>
                  <select
                    value={selectedSrId}
                    onChange={(e) => setSelectedSrId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {srs
                      .filter((s) => s.status === "Active")
                      .map((sr) => (
                        <option key={sr.id} value={sr.id}>
                          {sr.name} — {sr.area_route}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Issue Date</label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5">Product</th>
                      <th className="px-3 py-2.5 text-right">Available</th>
                      <th className="px-3 py-2.5 text-center w-24">Bundles</th>
                      <th className="px-3 py-2.5 text-center w-24">Loose Pcs</th>
                      <th className="px-3 py-2.5 text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products.map((p) => {
                      const q = quantities[p.id] ?? { bundles: "", loose: "" };
                      const b = Math.max(0, Math.floor(Number(q.bundles || 0)));
                      const l = Math.max(0, Math.floor(Number(q.loose || 0)));
                      const reqPcs = b * p.bundle_size + l;
                      const overStock = reqPcs > p.current_stock;
                      const val = b * p.bundle_price + l * p.unit_price;
                      return (
                        <tr key={p.id} className={overStock ? "bg-rose-50" : ""}>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-800">{p.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {p.bundle_size} pcs/bdl • {formatCurrency(p.bundle_price)}/bdl
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-600">
                            {pcsToBundleText(p.current_stock, p.bundle_size)}
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min="0"
                              placeholder="0"
                              value={q.bundles}
                              onChange={(e) => updateQty(p.id, "bundles", e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2 py-1 text-center font-semibold"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min="0"
                              placeholder="0"
                              value={q.loose}
                              onChange={(e) => updateQty(p.id, "loose", e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2 py-1 text-center font-semibold"
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                            {val > 0 ? formatCurrency(val) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <div className="text-sm">
                  <span className="text-slate-500">Total Challan Stock Value: </span>
                  <span className="text-lg font-bold text-blue-700">{formatCurrency(totalChallanValue)}</span>
                </div>
                <button
                  type="submit"
                  disabled={issuing || issueLines.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
                >
                  {issuing ? "Issuing..." : "Issue Stock & Create Challan"}
                </button>
              </div>
            </form>
          </section>

          {/* Challan History */}
          <section className="xl:col-span-2 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="font-bold text-slate-900">Recent Morning Challans</h2>
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {loading ? (
                <div className="text-sm text-slate-400">Loading challans...</div>
              ) : (
                challans.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 transition space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900">{ch.challan_no}</span>
                      {ch.status === "Settled" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Settled
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
                          <Clock className="h-3 w-3" /> Issued
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      SR: <span className="font-semibold text-slate-800">{ch.sr_name}</span> • {ch.issue_date}
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <span className="text-xs font-bold text-blue-700">
                        {formatCurrency(ch.total_value)} ({ch.total_bundle_issued} bdl)
                      </span>
                      <button
                        onClick={() => setPreviewChallan(ch)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-600"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print Sheet
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : (
        /* SR Profiles & Performance */
        <div className="no-print grid grid-cols-1 md:grid-cols-2 gap-4">
          {srs.map((sr) => (
            <div
              key={sr.id}
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-base text-slate-900">{sr.name}</h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {sr.area_route} • {sr.phone}
                  </div>
                </div>
                <button
                  onClick={() => toggleSrStatus(sr)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    sr.status === "Active"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-500 border border-slate-200"
                  }`}
                >
                  {sr.status}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-[11px] text-slate-500">Total Sales</div>
                  <div className="font-bold text-sm text-slate-900">{formatCurrency(sr.total_sales)}</div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <div className="text-[11px] text-emerald-700">Cash Collected</div>
                  <div className="font-bold text-sm text-emerald-700">
                    {formatCurrency(sr.total_cash_collected)}
                  </div>
                </div>
                <div className={`rounded-xl p-2.5 ${sr.current_balance > 0 ? "bg-rose-50" : "bg-slate-50"}`}>
                  <div className="text-[11px] text-slate-500">Shortage Liability</div>
                  <div
                    className={`font-bold text-sm ${
                      sr.current_balance > 0 ? "text-rose-700" : "text-slate-700"
                    }`}
                  >
                    {formatCurrency(sr.current_balance)}
                  </div>
                </div>
              </div>

              {sr.current_balance > 0 && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium">
                    <ShieldAlert className="h-4 w-4" /> Pending evening settlement shortage
                  </span>
                  <button
                    onClick={() => clearSrLiability(sr)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold"
                  >
                    Record Recovery
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Printable Challan Sheet Modal */}
      {previewChallan && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div className="no-print flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900">Digital Morning Challan</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  <Printer className="h-4 w-4" /> Print Challan
                </button>
                <button
                  onClick={() => setPreviewChallan(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex justify-between items-start border-b pb-3">
                <div>
                  <div className="text-lg font-bold text-slate-900">MORNING STOCK CHALLAN</div>
                  <div className="text-xs text-slate-500">Challan No: {previewChallan.challan_no}</div>
                </div>
                <div className="text-right text-xs">
                  <div className="font-semibold text-slate-900">SR: {previewChallan.sr_name}</div>
                  <div className="text-slate-500">Route: {previewChallan.sr_route}</div>
                  <div className="text-slate-500">Date: {previewChallan.issue_date}</div>
                </div>
              </div>

              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600">
                    <th className="py-2">Product</th>
                    <th className="py-2 text-center">Bundles</th>
                    <th className="py-2 text-center">Loose Pcs</th>
                    <th className="py-2 text-right">Total Pcs</th>
                    <th className="py-2 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(previewChallan.items ?? []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 font-medium">
                        {item.product_name} ({item.product_size})
                      </td>
                      <td className="py-2 text-center">{item.bundles}</td>
                      <td className="py-2 text-center">{item.loose_pcs}</td>
                      <td className="py-2 text-right">{item.total_pcs}</td>
                      <td className="py-2 text-right font-semibold">{formatCurrency(item.line_value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-between items-center pt-3 border-t border-slate-300 font-bold">
                <span>Total Issued Stock Value</span>
                <span className="text-lg">{formatCurrency(previewChallan.total_value)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add SR Modal */}
      {srModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Add Sales Representative</h2>
              <button onClick={() => setSrModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddSr} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Full Name *</label>
                <input
                  required
                  value={srForm.name}
                  onChange={(e) => setSrForm({ ...srForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Mobile Number *</label>
                <input
                  required
                  value={srForm.phone}
                  onChange={(e) => setSrForm({ ...srForm, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Market Route / Area *</label>
                <input
                  required
                  value={srForm.area_route}
                  onChange={(e) => setSrForm({ ...srForm, area_route: e.target.value })}
                  placeholder="e.g. Mirpur 1 - 10 Route"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSrModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold"
                >
                  Save SR
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
