"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Banknote,
  AlertTriangle,
  Package,
  ArrowRight,
  Clock,
  Trophy,
  Calculator,
  ClipboardList,
  Scale,
  Receipt,
} from "lucide-react";
import { formatCurrency, pcsToBundleText } from "@/lib/format";
import type { Product } from "@/lib/types";

interface DashboardData {
  settings: { company_name?: string; tagline?: string; currency?: string };
  today: string;
  todaySales: {
    total_sales: number;
    total_cash: number;
    total_new_due: number;
    invoice_count: number;
    due_collected: number;
  };
  inventoryStats: {
    product_count: number;
    total_pcs: number;
    stock_value: number;
    low_stock_count: number;
  };
  lowStockProducts: Product[];
  pendingChallans: {
    id: number;
    challan_no: string;
    sr_name: string;
    sr_route: string;
    issue_date: string;
    total_bundle_issued: number;
    total_value: number;
  }[];
  srRanking: {
    id: number;
    name: string;
    area_route: string;
    total_cash_collected: number;
    total_sales: number;
    current_balance: number;
  }[];
  retailerSummary: {
    total_market_due: number;
    over_limit_count: number;
  };
  recentInvoices: {
    id: number;
    invoice_no: string;
    shop_name: string | null;
    sr_name: string;
    total_bill: number;
    cash_received: number;
    due_amount: number;
    date: string;
  }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Quick Bundle Calculator state
  const [calcProductId, setCalcProductId] = useState<number>(0);
  const [calcBundles, setCalcBundles] = useState<string>("5");
  const [calcPcs, setCalcPcs] = useState<string>("60");

  useEffect(() => {
    Promise.all([
      fetch("/api/dashboard").then(async (r) => {
        const j = await r.json();
        if (!r.ok || j.error || !j.todaySales) throw new Error(j.error || "Failed to load dashboard");
        return j;
      }),
      fetch("/api/products").then(async (r) => {
        const j = await r.json();
        if (!r.ok) return { products: [] };
        return j;
      }),
    ])
      .then(([dash, prodRes]) => {
        setData(dash);
        const list: Product[] = prodRes.products ?? [];
        setProducts(list);
        if (list.length > 0) {
          setCalcProductId(list[0].id);
          setCalcBundles("2");
          setCalcPcs(String(list[0].bundle_size * 2));
        }
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : "Database connection error");
      })
      .finally(() => setLoading(false));
  }, []);

  const cur = data?.settings?.currency || "৳";
  const selectedProd = products.find((p) => p.id === calcProductId);

  const handleBundleChange = (val: string) => {
    setCalcBundles(val);
    if (!selectedProd) return;
    const b = Math.max(0, Number(val) || 0);
    setCalcPcs(String(Math.round(b * selectedProd.bundle_size)));
  };

  const handlePcsChange = (val: string) => {
    setCalcPcs(val);
    if (!selectedProd) return;
    const p = Math.max(0, Number(val) || 0);
    setCalcBundles((p / selectedProd.bundle_size).toFixed(2).replace(/\.00$/, ""));
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-slate-200 rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-slate-200 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-rose-200 shadow-xs space-y-3">
        <h2 className="text-lg font-bold text-rose-700">Unable to Load Dashboard Data</h2>
        <p className="text-sm text-slate-600">{loadError || "Unknown error"}</p>
        <p className="text-xs text-slate-500">
          If hosted on Vercel, make sure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> are set in Environment Variables and{" "}
          <code>supabase/schema.sql</code> has been executed in Supabase SQL Editor.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const totalCashInToday = data.todaySales.total_cash + data.todaySales.due_collected;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0f2942] via-[#153a5c] to-[#1e40af] text-white p-6 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-medium text-sky-200 mb-2">
              <span>Distribution Business Management System</span>
              <span>•</span>
              <span>{data.today}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {data.settings?.company_name || "Metro Trade Distribution"}
            </h1>
            <p className="text-sm text-sky-100/80 mt-1">
              {data.settings?.tagline || "Automated Stock-Out, Bundle Calculator, Due Ledger & Evening Settlement"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/srs"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-sm font-semibold shadow-md transition"
            >
              <ClipboardList className="h-4 w-4" />
              Issue Morning Stock
            </Link>
            <Link
              href="/calculator"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold backdrop-blur-xs transition"
            >
              <Calculator className="h-4 w-4" />
              New Memo / Calc
            </Link>
            <Link
              href="/settlement"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold shadow-md transition"
            >
              <Scale className="h-4 w-4" />
              Evening Settlement
            </Link>
          </div>
        </div>
      </section>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Today&apos;s Total Sales
            </span>
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(data.todaySales.total_sales, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.todaySales.invoice_count} invoice(s) • New due:{" "}
            <span className="font-semibold text-amber-600">
              {formatCurrency(data.todaySales.total_new_due, cur)}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Today&apos;s Cash Collected
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Banknote className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-700">
            {formatCurrency(totalCashInToday, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Sales cash {formatCurrency(data.todaySales.total_cash, cur)} + Due recovery{" "}
            {formatCurrency(data.todaySales.due_collected, cur)}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Market Due
            </span>
            <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(data.retailerSummary.total_market_due, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.retailerSummary.over_limit_count > 0 ? (
              <span className="text-rose-600 font-semibold">
                {data.retailerSummary.over_limit_count} shop(s) over credit limit
              </span>
            ) : (
              "All shops within credit limit"
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Godown Stock Value
            </span>
            <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Package className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(data.inventoryStats.stock_value, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.inventoryStats.product_count} SKUs •{" "}
            <span
              className={
                data.inventoryStats.low_stock_count > 0
                  ? "text-rose-600 font-semibold"
                  : "text-emerald-600 font-semibold"
              }
            >
              {data.inventoryStats.low_stock_count} low stock alert(s)
            </span>
          </div>
        </div>
      </section>

      {/* Daily Workflow Roadmap */}
      <section className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Clock className="h-4 w-4 text-blue-600" />
            Daily Operational Workflow
          </h2>
          <span className="text-xs text-slate-500">3-Step Automated Distribution Cycle</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/srs"
            className="group p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition"
          >
            <div className="flex items-center justify-between text-xs font-bold text-blue-700">
              <span>STEP 1 • 8:00 AM – 9:00 AM</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition" />
            </div>
            <div className="font-semibold text-slate-900 mt-1">Stock-Out & Digital Challan</div>
            <p className="text-xs text-slate-600 mt-1">
              Select SR & bundles to auto-deduct godown inventory and issue digital morning challan.
            </p>
          </Link>

          <Link
            href="/calculator"
            className="group p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition"
          >
            <div className="flex items-center justify-between text-xs font-bold text-indigo-700">
              <span>STEP 2 • 10:00 AM – 5:00 PM</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition" />
            </div>
            <div className="font-semibold text-slate-900 mt-1">Market Sales & Due Memos</div>
            <p className="text-xs text-slate-600 mt-1">
              Convert bundles to pcs automatically, generate shop memos, record cash & track retailer dues.
            </p>
          </Link>

          <Link
            href="/settlement"
            className="group p-4 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition"
          >
            <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
              <span>STEP 3 • 6:00 PM – 7:00 PM</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition" />
            </div>
            <div className="font-semibold text-slate-900 mt-1">Evening Cash Settlement</div>
            <p className="text-xs text-slate-600 mt-1">
              Verify Morning Value = Cash + Market Due + Returns. Detect any shortage in one click.
            </p>
          </Link>
        </div>
      </section>

      {/* Main Grid: Quick Bundle Calculator + SR Ranking + Open Challans */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Bundle Calculator */}
        <section className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Calculator className="h-4 w-4 text-sky-600" />
              Quick Bundle Converter
            </h2>
            <Link href="/calculator" className="text-xs font-semibold text-blue-600 hover:underline">
              Full POS →
            </Link>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Select Product</label>
              <select
                value={calcProductId}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  setCalcProductId(nextId);
                  const p = products.find((item) => item.id === nextId);
                  if (p) {
                    const b = Number(calcBundles) || 1;
                    setCalcPcs(String(Math.round(b * p.bundle_size)));
                  }
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.size}) — {p.bundle_size} pcs/bdl
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Bundles / Cartons</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={calcBundles}
                  onChange={(e) => handleBundleChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Total Pieces</label>
                <input
                  type="number"
                  min="0"
                  value={calcPcs}
                  onChange={(e) => handlePcsChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {selectedProd && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Breakdown:</span>
                  <span className="font-semibold text-slate-800">
                    {pcsToBundleText(Number(calcPcs) || 0, selectedProd.bundle_size)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Rate:</span>
                  <span className="font-medium text-slate-700">
                    {formatCurrency(selectedProd.bundle_price, cur)}/bdl •{" "}
                    {formatCurrency(selectedProd.unit_price, cur)}/pc
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200 text-sm">
                  <span className="font-semibold text-slate-700">Estimated Bill:</span>
                  <span className="font-bold text-blue-700">
                    {formatCurrency((Number(calcPcs) || 0) * selectedProd.unit_price, cur)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* SR Cash Collection Ranking */}
        <section className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              SR Cash Collection Ranking
            </h2>
            <Link href="/srs" className="text-xs font-semibold text-blue-600 hover:underline">
              All SRs →
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.srRanking.map((sr, idx) => (
              <div
                key={sr.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      idx === 0
                        ? "bg-amber-100 text-amber-700"
                        : idx === 1
                        ? "bg-slate-200 text-slate-700"
                        : "bg-blue-50 text-blue-700"
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">{sr.name}</div>
                    <div className="text-xs text-slate-500 truncate">{sr.area_route}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-sm text-emerald-700">
                    {formatCurrency(sr.total_cash_collected, cur)}
                  </div>
                  {sr.current_balance > 0 && (
                    <div className="text-[11px] font-semibold text-rose-600">
                      Shortage: {formatCurrency(sr.current_balance, cur)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pending Evening Settlements + Low Stock */}
        <section className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Scale className="h-4 w-4 text-emerald-600" />
              Open Morning Challans
            </h2>
            <Link href="/settlement" className="text-xs font-semibold text-blue-600 hover:underline">
              Settle Now →
            </Link>
          </div>

          {data.pendingChallans.length === 0 ? (
            <div className="text-xs text-slate-500 bg-emerald-50 border border-emerald-100 rounded-xl p-4">
              All morning challans have been settled!
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.pendingChallans.map((ch) => (
                <Link
                  key={ch.id}
                  href={`/settlement?challan=${ch.id}`}
                  className="block p-3 rounded-xl border border-amber-200 bg-amber-50/50 hover:bg-amber-50 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-800">{ch.challan_no}</span>
                    <span className="text-xs font-bold text-slate-900">
                      {formatCurrency(ch.total_value, cur)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    {ch.sr_name} • {ch.total_bundle_issued} bdl • {ch.issue_date}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {data.lowStockProducts.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-700 uppercase tracking-wide">
                  Low Stock Alerts
                </span>
                <Link href="/products" className="text-xs font-semibold text-rose-600 hover:underline">
                  Restock →
                </Link>
              </div>
              {data.lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-rose-50 border border-rose-100"
                >
                  <span className="font-medium text-slate-800 truncate">{p.name}</span>
                  <span className="font-bold text-rose-700 shrink-0">
                    {pcsToBundleText(p.current_stock, p.bundle_size)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Invoices */}
      <section className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Receipt className="h-4 w-4 text-blue-600" />
            Recent Market Invoices
          </h2>
          <Link href="/calculator" className="text-xs font-semibold text-blue-600 hover:underline">
            Create Invoice →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4">Invoice No</th>
                <th className="py-2.5 pr-4">Retailer Shop</th>
                <th className="py-2.5 pr-4">SR</th>
                <th className="py-2.5 pr-4 text-right">Total Bill</th>
                <th className="py-2.5 pr-4 text-right">Cash</th>
                <th className="py-2.5 text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-semibold text-slate-800">{inv.invoice_no}</td>
                  <td className="py-2.5 pr-4 text-slate-700">{inv.shop_name || "Walk-in Cash Sale"}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{inv.sr_name}</td>
                  <td className="py-2.5 pr-4 text-right font-semibold">
                    {formatCurrency(inv.total_bill, cur)}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-emerald-700 font-medium">
                    {formatCurrency(inv.cash_received, cur)}
                  </td>
                  <td className="py-2.5 text-right font-semibold text-amber-600">
                    {formatCurrency(inv.due_amount, cur)}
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
