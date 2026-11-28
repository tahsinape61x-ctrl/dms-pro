"use client";

import React, { useEffect, useState } from "react";
import { Scale, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import type { ChallanItem, SrSettlement } from "@/lib/types";

interface OpenChallan {
  id: number;
  challan_no: string;
  sr_id: number;
  sr_name: string;
  sr_route: string;
  issue_date: string;
  total_value: number;
  logged_market_due: number;
  logged_cash: number;
  items: (ChallanItem & { bundle_price: number })[];
}

export default function EveningSettlementPage() {
  const [openChallans, setOpenChallans] = useState<OpenChallan[]>([]);
  const [settlements, setSettlements] = useState<SrSettlement[]>([]);
  const [selectedChallanId, setSelectedChallanId] = useState<number>(0);
  const [cashDeposited, setCashDeposited] = useState("0");
  const [marketDue, setMarketDue] = useState("0");
  const [returnQty, setReturnQty] = useState<Record<number, { bundles: string; loose: string }>>({});
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = async () => {
    const res = await fetch("/api/settlements");
    const data = await res.json();
    const open: OpenChallan[] = data.openChallans ?? [];
    setOpenChallans(open);
    setSettlements(data.settlements ?? []);
    if (open.length > 0) {
      const first = open[0];
      setSelectedChallanId(first.id);
      setCashDeposited(String(first.logged_cash || 0));
      setMarketDue(String(first.logged_market_due || 0));
      setReturnQty({});
    } else {
      setSelectedChallanId(0);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeChallan = openChallans.find((c) => c.id === selectedChallanId);

  const selectChallan = (id: number) => {
    setSelectedChallanId(id);
    const ch = openChallans.find((c) => c.id === id);
    if (ch) {
      setCashDeposited(String(ch.logged_cash || 0));
      setMarketDue(String(ch.logged_market_due || 0));
      setReturnQty({});
    }
  };

  const updateReturn = (productId: number, field: "bundles" | "loose", value: string) => {
    setReturnQty((prev) => ({
      ...prev,
      [productId]: {
        bundles: field === "bundles" ? value : prev[productId]?.bundles ?? "",
        loose: field === "loose" ? value : prev[productId]?.loose ?? "",
      },
    }));
  };

  const returnValue = (activeChallan?.items ?? []).reduce((sum, item) => {
    const q = returnQty[item.product_id];
    const b = Math.max(0, Math.floor(Number(q?.bundles || 0)));
    const l = Math.max(0, Math.floor(Number(q?.loose || 0)));
    const bSize = item.bundle_size || 1;
    const bPrice = item.bundle_price || item.unit_price * bSize;
    return sum + b * bPrice + l * item.unit_price;
  }, 0);

  const issuedVal = activeChallan?.total_value ?? 0;
  const cashVal = Math.max(0, Number(cashDeposited) || 0);
  const dueVal = Math.max(0, Number(marketDue) || 0);
  const totalAccounted = cashVal + dueVal + returnValue;
  const diff = Number((issuedVal - totalAccounted).toFixed(2));
  const shortage = Math.max(0, diff);

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChallan) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const returns = activeChallan.items
        .map((item) => {
          const q = returnQty[item.product_id];
          return {
            product_id: item.product_id,
            bundles: Math.max(0, Math.floor(Number(q?.bundles || 0))),
            loose_pcs: Math.max(0, Math.floor(Number(q?.loose || 0))),
          };
        })
        .filter((r) => r.bundles > 0 || r.loose_pcs > 0);

      const res = await fetch("/api/settlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challan_id: activeChallan.id,
          cash_deposited: cashVal,
          market_due: dueVal,
          notes,
          returns,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to settle");

      setNotes("");
      setMessage({
        type: "ok",
        text: `Challan ${activeChallan.challan_no} settled! Returned goods restored to godown.${
          json.settlement.shortage > 0
            ? ` Shortage of ${formatCurrency(json.settlement.shortage)} added to SR liability.`
            : ""
        }`,
      });
      await loadData();
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Settlement error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Scale className="h-6 w-6 text-emerald-600" />
          Daily Evening Settlement (6:00 – 7:00 PM)
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Reconcile SR cash deposits, new market dues, and returned unsold goods against morning stock.
        </p>
      </div>

      {/* Balancing Equation Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 border border-amber-200 p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-2">
          Distributor Balancing Equation
        </div>
        <div className="text-sm sm:text-base font-bold text-slate-900 flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-lg bg-white border border-slate-200">Morning Stock Value</span>
          <span>=</span>
          <span className="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-900">Cash Deposited</span>
          <span>+</span>
          <span className="px-3 py-1 rounded-lg bg-amber-100 text-amber-900">New Market Due</span>
          <span>+</span>
          <span className="px-3 py-1 rounded-lg bg-blue-100 text-blue-900">Unsold Returned Goods</span>
        </div>
        <p className="text-xs text-slate-600 mt-2">
          If (Cash + New Due + Returns) is less than Morning Stock Value, the difference is flagged in{" "}
          <strong className="text-rose-700">Red as Shortage</strong> and automatically recorded on the SR&apos;s account.
        </p>
      </section>

      {message && (
        <div
          className={`p-4 rounded-xl text-sm font-medium border ${
            message.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Settlement Form */}
      {openChallans.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-2">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
          <div className="font-bold text-slate-900">No Open Morning Challans Pending</div>
          <p className="text-sm text-slate-500">
            All issued challans have been settled. Issue a new morning challan from SR &amp; Challans.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSettle} className="grid grid-cols-1 xl:grid-cols-5 gap-6">
          <section className="xl:col-span-3 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Select Open Morning Challan</label>
              <select
                value={selectedChallanId}
                onChange={(e) => selectChallan(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold bg-white"
              >
                {openChallans.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.challan_no} — {c.sr_name} ({c.issue_date}) • Value: {formatCurrency(c.total_value)}
                  </option>
                ))}
              </select>
            </div>

            {activeChallan && (
              <>
                <div className="text-xs font-bold uppercase text-slate-500">
                  Returned Unsold Goods (Restored to Godown)
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                      <tr>
                        <th className="px-3 py-2">Product Issued</th>
                        <th className="px-3 py-2 text-center">Morning Qty</th>
                        <th className="px-3 py-2 text-center w-24">Ret. Bdl</th>
                        <th className="px-3 py-2 text-center w-24">Ret. Pcs</th>
                        <th className="px-3 py-2 text-right">Return Val</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeChallan.items.map((item) => {
                        const q = returnQty[item.product_id] ?? { bundles: "", loose: "" };
                        const b = Math.max(0, Math.floor(Number(q.bundles || 0)));
                        const l = Math.max(0, Math.floor(Number(q.loose || 0)));
                        const bSize = item.bundle_size || 1;
                        const bPrice = item.bundle_price || item.unit_price * bSize;
                        const retVal = b * bPrice + l * item.unit_price;
                        return (
                          <tr key={item.id}>
                            <td className="px-3 py-2 font-semibold text-slate-800">{item.product_name}</td>
                            <td className="px-3 py-2 text-center text-slate-600">
                              {item.bundles} bdl {item.loose_pcs > 0 ? `+ ${item.loose_pcs} pcs` : ""}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min="0"
                                placeholder="0"
                                value={q.bundles}
                                onChange={(e) => updateReturn(item.product_id, "bundles", e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-2 py-1 text-center font-semibold"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min="0"
                                placeholder="0"
                                value={q.loose}
                                onChange={(e) => updateReturn(item.product_id, "loose", e.target.value)}
                                className="w-full rounded-lg border border-slate-300 px-2 py-1 text-center font-semibold"
                              />
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-blue-700">
                              {retVal > 0 ? formatCurrency(retVal) : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Cash Deposited by SR (৳) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={cashDeposited}
                      onChange={(e) => setCashDeposited(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-bold text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      New Market Due (Auto from invoices: {formatCurrency(activeChallan.logged_market_due)})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={marketDue}
                      onChange={(e) => setMarketDue(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-bold text-amber-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Settlement Note</label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional explanation for variance or damaged returns..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}
          </section>

          {/* Live Settlement Summary Card */}
          <section className="xl:col-span-2 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <h2 className="font-bold text-slate-900">Live Reconciliation Summary</h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between p-3 rounded-xl bg-slate-50">
                  <span className="text-slate-600">Morning Stock Issued</span>
                  <span className="font-bold text-slate-900">{formatCurrency(issuedVal)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-emerald-700">
                  <span>(-) Cash Deposited</span>
                  <span className="font-semibold">{formatCurrency(cashVal)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-amber-700">
                  <span>(-) New Market Due</span>
                  <span className="font-semibold">{formatCurrency(dueVal)}</span>
                </div>
                <div className="flex justify-between px-3 py-1.5 text-blue-700">
                  <span>(-) Unsold Returns</span>
                  <span className="font-semibold">{formatCurrency(returnValue)}</span>
                </div>
              </div>

              {shortage > 0 ? (
                <div className="p-4 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-800 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <AlertTriangle className="h-5 w-5 text-rose-600" />
                    SHORTAGE DETECTED
                  </div>
                  <div className="text-2xl font-extrabold text-rose-700">{formatCurrency(shortage)}</div>
                  <div className="text-xs">
                    This shortage will be added to <strong>{activeChallan?.sr_name}</strong>&apos;s liability account.
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-300 text-emerald-800 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    BALANCED (৳0 SHORTAGE)
                  </div>
                  <div className="text-xs">
                    {diff < 0
                      ? `Excess of ${formatCurrency(Math.abs(diff))} recorded.`
                      : "All morning goods are 100% accounted for."}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !activeChallan}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
            >
              {submitting ? "Settling..." : "Confirm & Close Daily Settlement"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        </form>
      )}

      {/* Past Settlements Register */}
      <section className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
        <h2 className="font-bold text-slate-900">Settlement History Register</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
              <tr>
                <th className="px-4 py-2.5">Date / Challan</th>
                <th className="px-4 py-2.5">SR</th>
                <th className="px-4 py-2.5 text-right">Issued Value</th>
                <th className="px-4 py-2.5 text-right">Cash</th>
                <th className="px-4 py-2.5 text-right">Market Due</th>
                <th className="px-4 py-2.5 text-right">Returns</th>
                <th className="px-4 py-2.5 text-right">Shortage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {settlements.map((st) => (
                <tr key={st.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900">{st.challan_no || `ST-${st.id}`}</div>
                    <div className="text-xs text-slate-500">{st.date}</div>
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{st.sr_name}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(st.total_stock_value)}</td>
                  <td className="px-4 py-2.5 text-right text-emerald-700 font-medium">
                    {formatCurrency(st.cash_deposited)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-amber-700 font-medium">
                    {formatCurrency(st.market_due)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-blue-700 font-medium">
                    {formatCurrency(st.return_value)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold">
                    {st.shortage > 0 ? (
                      <span className="text-rose-600">{formatCurrency(st.shortage)}</span>
                    ) : (
                      <span className="text-emerald-600">৳0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
