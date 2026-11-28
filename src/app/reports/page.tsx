"use client";

import React, { useEffect, useState } from "react";
import { FileBarChart2, Printer, Download, Settings, Save, Database, TrendingUp, CalendarDays, Sheet, Copy, Check } from "lucide-react";
import { formatCurrency, pcsToBundleText } from "@/lib/format";
import type { BusinessSettings, DailyBreakdownRow, Product, Retailer } from "@/lib/types";

interface ReportPayload {
  mode: "supabase" | "sqlite";
  month: string;
  settings: BusinessSettings;
  monthlySales: {
    invoice_count: number;
    gross_sales: number;
    total_discount: number;
    net_sales: number;
    cash_from_sales: number;
    new_credit_due: number;
    due_collected: number;
    total_cogs: number;
    gross_profit: number;
    net_profit: number;
  };
  monthlySettlements: {
    count: number;
    total_issued: number;
    total_cash_deposited: number;
    total_returned: number;
    total_shortage: number;
  };
  dailyBreakdown: DailyBreakdownRow[];
  inventory: Product[];
  retailers: Retailer[];
  srPerformance: {
    id: number;
    name: string;
    area_route: string;
    status: string;
    current_balance: number;
    total_sales: number;
    cash_collected: number;
    total_shortage: number;
  }[];
}

export default function ReportsAndPdfPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [settingsForm, setSettingsForm] = useState<BusinessSettings>({
    company_name: "",
    tagline: "",
    phone: "",
    address: "",
    currency: "৳",
    sheets_webhook_url: "",
  });
  const [savedMsg, setSavedMsg] = useState("");
  const [copiedScript, setCopiedScript] = useState(false);
  const [reportError, setReportError] = useState("");

  const APPS_SCRIPT_CODE = `function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var body = JSON.parse(e.postData.contents);
  var tabMap = { product: "Products_Stock", challan: "Challans", invoice: "Invoices", due_payment: "Due_Payments", settlement: "Settlements" };
  var sheetName = tabMap[body.event] || "Live_Events";
  var sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Timestamp", "Event", "Payload JSON"]);
  }
  sheet.appendRow([body.timestamp, body.event, JSON.stringify(body.data)]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;

  const loadReport = async (m: string) => {
    setReportError("");
    const res = await fetch(`/api/reports?month=${m}`);
    const data = await res.json();
    if (!res.ok || data.error || !data.monthlySales) {
      setReportError(data.error || "Failed to load report");
      return;
    }
    setReport(data);
    if (data.settings) setSettingsForm(data.settings);
  };

  useEffect(() => {
    loadReport(month);
  }, [month]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settingsForm),
    });
    if (res.ok) {
      setSavedMsg("Business details saved!");
      setTimeout(() => setSavedMsg(""), 2500);
      await loadReport(month);
    }
  };

  const downloadCsv = (filename: string, rows: (string | number)[][]) => {
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportDailyCsv = () => {
    if (!report) return;
    downloadCsv(`daily-sales-profit-${month}.csv`, [
      ["Date", "Invoices", "Gross Sales", "Discount", "Net Sales", "Purchase Cost (COGS)", "Gross Profit", "Cash From Sales", "Due Collected", "New Due", "SR Shortage"],
      ...report.dailyBreakdown.map((d) => [
        d.date,
        d.invoice_count,
        d.gross_sales.toFixed(2),
        d.discount.toFixed(2),
        d.net_sales.toFixed(2),
        d.cogs.toFixed(2),
        d.gross_profit.toFixed(2),
        d.cash_from_sales.toFixed(2),
        d.due_collected.toFixed(2),
        d.new_due.toFixed(2),
        d.shortage.toFixed(2),
      ]),
    ]);
  };

  const exportInventoryCsv = () => {
    if (!report) return;
    downloadCsv(`inventory-statement-${month}.csv`, [
      ["ID", "Name", "Size", "Category", "Bundle Size", "Cost Price", "Unit Price", "Bundle Price", "Stock Pcs", "Cost Value", "Sale Value"],
      ...report.inventory.map((p) => [
        p.id,
        `"${p.name}"`,
        `"${p.size}"`,
        `"${p.category}"`,
        p.bundle_size,
        p.cost_price,
        p.unit_price,
        p.bundle_price,
        p.current_stock,
        (p.current_stock * p.cost_price).toFixed(2),
        (p.current_stock * p.unit_price).toFixed(2),
      ]),
    ]);
  };

  if (reportError) {
    return <div className="p-6 bg-white rounded-2xl border border-rose-200 text-rose-700 text-sm">{reportError}</div>;
  }

  if (!report) {
    return <div className="p-8 text-slate-400">Loading financial statement...</div>;
  }

  const cur = report.settings?.currency || "৳";
  const totalSaleStockValue = report.inventory.reduce((s, p) => s + p.current_stock * p.unit_price, 0);
  const totalCostStockValue = report.inventory.reduce((s, p) => s + p.current_stock * p.cost_price, 0);
  const totalMarketDue = report.retailers.reduce((s, r) => s + r.total_due, 0);
  const totalCashInflow = report.monthlySales.cash_from_sales + report.monthlySales.due_collected;
  const marginPct =
    report.monthlySales.net_sales > 0
      ? ((report.monthlySales.gross_profit / report.monthlySales.net_sales) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <FileBarChart2 className="h-6 w-6 text-blue-600" />
              Financial Reports, Daily Log &amp; PDF
            </h1>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                report.mode === "supabase"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-600 border border-slate-200"
              }`}
            >
              <Database className="h-3 w-3" />
              {report.mode === "supabase" ? "Supabase Cloud" : "Local SQLite"}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Pick any month to inspect day-by-day sales, real profit &amp; loss (COGS), SR performance, and inventory valuation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          />
          <button
            onClick={exportDailyCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Download className="h-4 w-4" /> Daily Sales CSV
          </button>
          <button
            onClick={exportInventoryCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Download className="h-4 w-4" /> Stock CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
          >
            <Printer className="h-4 w-4" /> Export PDF / Print
          </button>
        </div>
      </div>

      {/* Printable Report Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-6 print-card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{report.settings?.company_name}</h2>
            <p className="text-xs text-slate-500">
              {report.settings?.address} • {report.settings?.phone}
            </p>
          </div>
          <div className="sm:text-right">
            <div className="text-xs font-bold uppercase text-blue-700">Monthly Profit &amp; Loss + Inventory Statement</div>
            <div className="text-sm font-semibold text-slate-700">Period: {month}</div>
          </div>
        </div>

        {/* Profit & Loss + Cash KPI Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Net Sales ({report.monthlySales.invoice_count} inv)</div>
            <div className="text-lg font-bold text-slate-900 mt-1">
              {formatCurrency(report.monthlySales.net_sales, cur)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              COGS: {formatCurrency(report.monthlySales.total_cogs, cur)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="text-xs text-emerald-800 font-medium flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" /> Gross Profit ({marginPct}%)
            </div>
            <div className="text-lg font-bold text-emerald-700 mt-1">
              {formatCurrency(report.monthlySales.gross_profit, cur)}
            </div>
            <div className="text-[11px] text-emerald-800/80 mt-0.5">
              Net (after shortage): {formatCurrency(report.monthlySales.net_profit, cur)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200">
            <div className="text-xs text-sky-800 font-medium">Total Cash Inflow</div>
            <div className="text-lg font-bold text-sky-700 mt-1">{formatCurrency(totalCashInflow, cur)}</div>
            <div className="text-[11px] text-sky-800/80 mt-0.5">
              Sales + {formatCurrency(report.monthlySales.due_collected, cur)} due recovery
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
            <div className="text-xs text-amber-800 font-medium">Market Due Balance</div>
            <div className="text-lg font-bold text-amber-700 mt-1">{formatCurrency(totalMarketDue, cur)}</div>
            <div className="text-[11px] text-amber-800/80 mt-0.5">
              New credit: {formatCurrency(report.monthlySales.new_credit_due, cur)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200">
            <div className="text-xs text-indigo-800 font-medium">Godown Stock Valuation</div>
            <div className="text-lg font-bold text-indigo-700 mt-1">{formatCurrency(totalSaleStockValue, cur)}</div>
            <div className="text-[11px] text-indigo-800/80 mt-0.5">
              Cost value: {formatCurrency(totalCostStockValue, cur)}
            </div>
          </div>
        </div>

        {/* Day-by-Day Sales & Profit Breakdown */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-blue-600" />
              Day-by-Day Sales &amp; Profit Breakdown ({month})
            </h3>
            <span className="text-xs text-slate-500">{report.dailyBreakdown.length} active day(s)</span>
          </div>
          {report.dailyBreakdown.length === 0 ? (
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
              No sales, due collections, or settlements recorded for {month}.
            </div>
          ) : (
            <div className="overflow-x-auto border rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5 text-center">Inv</th>
                    <th className="px-3 py-2.5 text-right">Net Sales</th>
                    <th className="px-3 py-2.5 text-right">Cost (COGS)</th>
                    <th className="px-3 py-2.5 text-right">Gross Profit</th>
                    <th className="px-3 py-2.5 text-right">Cash Sales</th>
                    <th className="px-3 py-2.5 text-right">Due Collected</th>
                    <th className="px-3 py-2.5 text-right">New Due</th>
                    <th className="px-3 py-2.5 text-right">Shortage</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {report.dailyBreakdown.map((d) => (
                    <tr key={d.date} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-semibold text-slate-900">{d.date}</td>
                      <td className="px-3 py-2 text-center">{d.invoice_count}</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatCurrency(d.net_sales, cur)}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{formatCurrency(d.cogs, cur)}</td>
                      <td
                        className={`px-3 py-2 text-right font-bold ${
                          d.gross_profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {formatCurrency(d.gross_profit, cur)}
                      </td>
                      <td className="px-3 py-2 text-right text-sky-700">{formatCurrency(d.cash_from_sales, cur)}</td>
                      <td className="px-3 py-2 text-right text-emerald-700">{formatCurrency(d.due_collected, cur)}</td>
                      <td className="px-3 py-2 text-right text-amber-700">{formatCurrency(d.new_due, cur)}</td>
                      <td className="px-3 py-2 text-right text-rose-600 font-semibold">
                        {d.shortage > 0 ? formatCurrency(d.shortage, cur) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SR Performance Table */}
        <div className="space-y-2">
          <h3 className="font-bold text-sm text-slate-900">SR Performance Summary ({month})</h3>
          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                <tr>
                  <th className="px-3 py-2.5">SR Name</th>
                  <th className="px-3 py-2.5">Route</th>
                  <th className="px-3 py-2.5 text-right">Sales</th>
                  <th className="px-3 py-2.5 text-right">Cash Collected</th>
                  <th className="px-3 py-2.5 text-right">Month Shortage</th>
                  <th className="px-3 py-2.5 text-right">Total Liability</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.srPerformance.map((sr) => (
                  <tr key={sr.id}>
                    <td className="px-3 py-2 font-semibold">{sr.name}</td>
                    <td className="px-3 py-2 text-slate-600">{sr.area_route}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(sr.total_sales, cur)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                      {formatCurrency(sr.cash_collected, cur)}
                    </td>
                    <td className="px-3 py-2 text-right text-rose-600">
                      {formatCurrency(sr.total_shortage, cur)}
                    </td>
                    <td className="px-3 py-2 text-right font-bold">{formatCurrency(sr.current_balance, cur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Inventory Valuation Table */}
        <div className="space-y-2">
          <h3 className="font-bold text-sm text-slate-900">Godown Inventory Statement</h3>
          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                <tr>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5 text-right">Cost/Pc</th>
                  <th className="px-3 py-2.5 text-right">Sale/Pc</th>
                  <th className="px-3 py-2.5 text-right">Current Stock</th>
                  <th className="px-3 py-2.5 text-right">Cost Valuation</th>
                  <th className="px-3 py-2.5 text-right">Sale Valuation</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.inventory.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2 font-semibold">
                      {p.name} ({p.size})
                    </td>
                    <td className="px-3 py-2 text-slate-600">{p.category}</td>
                    <td className="px-3 py-2 text-right text-slate-500">{formatCurrency(p.cost_price, cur)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(p.unit_price, cur)}</td>
                    <td className="px-3 py-2 text-right">{pcsToBundleText(p.current_stock, p.bundle_size)}</td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatCurrency(p.current_stock * p.cost_price, cur)}
                    </td>
                    <td className="px-3 py-2 text-right font-bold">
                      {formatCurrency(p.current_stock * p.unit_price, cur)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Business Profile Settings (No Print) */}
      <section className="no-print bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Settings className="h-4 w-4 text-slate-600" />
            Business &amp; Memo Header Settings
          </h2>
          {savedMsg && <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>}
        </div>
        <form onSubmit={saveSettings} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Company / Distributor Name</label>
            <input
              value={settingsForm.company_name}
              onChange={(e) => setSettingsForm({ ...settingsForm, company_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tagline</label>
            <input
              value={settingsForm.tagline}
              onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
            <input
              value={settingsForm.phone}
              onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Godown / Office Address</label>
            <input
              value={settingsForm.address}
              onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Google Sheets Webhook URL (Apps Script Web App)</label>
            <input
              value={settingsForm.sheets_webhook_url || ""}
              onChange={(e) => setSettingsForm({ ...settingsForm, sheets_webhook_url: e.target.value })}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">Currency Symbol</label>
              <input
                value={settingsForm.currency}
                onChange={(e) => setSettingsForm({ ...settingsForm, currency: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
            >
              <Save className="h-4 w-4" /> Save
            </button>
          </div>
        </form>
      </section>

      {/* Google Sheets & Excel Live Sync Guide (No Print) */}
      <section className="no-print bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Sheet className="h-4 w-4 text-emerald-600" />
            Google Sheets &amp; Microsoft Excel Live Sync
          </h2>
          <span className="text-xs text-slate-500">Auto-updates on every sale, due payment, stock-in &amp; settlement</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-bold text-slate-800">
              1. Excel Power Query / Google Sheets Live Feed URLs
            </div>
            <p className="text-xs text-slate-600">
              In Excel: <strong>Data → From Web</strong> • In Google Sheets:{" "}
              <code>=IMPORTDATA(&quot;URL&quot;)</code>
            </p>
            <div className="space-y-1.5 text-[11px] font-mono">
              {["products", "invoices", "retailers", "settlements", "daily"].map((tbl) => {
                const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
                const feedUrl = `${origin}/api/export/feed?table=${tbl}`;
                return (
                  <div key={tbl} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border">
                    <span className="truncate">{feedUrl}</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(feedUrl)}
                      className="ml-2 text-blue-600 font-sans font-semibold shrink-0 hover:underline"
                    >
                      Copy
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-900">
                2. Google Apps Script (Real-Time Push to Sheet)
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(APPS_SCRIPT_CODE);
                  setCopiedScript(true);
                  setTimeout(() => setCopiedScript(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"
              >
                {copiedScript ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedScript ? "Copied Script" : "Copy Script"}
              </button>
            </div>
            <p className="text-[11px] text-emerald-900/80">
              Open your Google Sheet → <strong>Extensions → Apps Script</strong> → paste this code →{" "}
              <strong>Deploy → New deployment → Web app (Anyone)</strong> → paste the URL above &amp; Save.
            </p>
            <pre className="text-[10px] bg-white border border-emerald-200 rounded-lg p-2.5 overflow-x-auto text-slate-700 leading-relaxed">
              {APPS_SCRIPT_CODE}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
