import { NextRequest, NextResponse } from "next/server";
import {
  getMonthlyReport,
  listInvoices,
  listProducts,
  listRetailersLedger,
  listSettlements,
} from "@/lib/store";

function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const table = url.searchParams.get("table") || "products";
    const format = url.searchParams.get("format") || "csv";
    const month = url.searchParams.get("month") || new Date().toISOString().slice(0, 7);

    let headers: string[] = [];
    let rows: (string | number | null | undefined)[][] = [];
    let jsonPayload: unknown = [];

    if (table === "products") {
      const products = await listProducts();
      headers = [
        "ID",
        "Product Name",
        "Size",
        "Category",
        "Bundle Size",
        "Cost Price",
        "Unit Price",
        "Bundle Price",
        "MRP",
        "Stock Pcs",
        "Min Alert",
        "Cost Value",
        "Sale Value",
      ];
      rows = products.map((p) => [
        p.id,
        p.name,
        p.size,
        p.category,
        p.bundle_size,
        p.cost_price,
        p.unit_price,
        p.bundle_price,
        p.mrp,
        p.current_stock,
        p.min_stock_alert,
        (p.current_stock * p.cost_price).toFixed(2),
        (p.current_stock * p.unit_price).toFixed(2),
      ]);
      jsonPayload = products;
    } else if (table === "invoices") {
      const invoices = await listInvoices();
      headers = [
        "Invoice No",
        "Date",
        "Shop Name",
        "SR Name",
        "Subtotal",
        "Discount",
        "Total Bill",
        "Cash Received",
        "Due Amount",
      ];
      rows = invoices.map((i) => [
        i.invoice_no,
        i.date,
        i.shop_name || "Walk-in Cash",
        i.sr_name,
        i.subtotal,
        i.discount,
        i.total_bill,
        i.cash_received,
        i.due_amount,
      ]);
      jsonPayload = invoices;
    } else if (table === "retailers") {
      const { retailers } = await listRetailersLedger();
      headers = ["ID", "Shop Name", "Owner", "Phone", "Address", "Total Due", "Credit Limit"];
      rows = retailers.map((r) => [
        r.id,
        r.shop_name,
        r.owner,
        r.phone,
        r.address,
        r.total_due,
        r.credit_limit,
      ]);
      jsonPayload = retailers;
    } else if (table === "settlements") {
      const { settlements } = await listSettlements();
      headers = [
        "ID",
        "Challan No",
        "Date",
        "SR Name",
        "Issued Value",
        "Cash Deposited",
        "Market Due",
        "Return Value",
        "Shortage",
        "Notes",
      ];
      rows = settlements.map((s) => [
        s.id,
        s.challan_no || `ST-${s.id}`,
        s.date,
        s.sr_name,
        s.total_stock_value,
        s.cash_deposited,
        s.market_due,
        s.return_value,
        s.shortage,
        s.notes,
      ]);
      jsonPayload = settlements;
    } else {
      const rep = await getMonthlyReport(month);
      headers = [
        "Date",
        "Invoices",
        "Gross Sales",
        "Discount",
        "Net Sales",
        "COGS",
        "Gross Profit",
        "Cash Sales",
        "Due Collected",
        "New Due",
        "Shortage",
      ];
      rows = rep.dailyBreakdown.map((d) => [
        d.date,
        d.invoice_count,
        d.gross_sales,
        d.discount,
        d.net_sales,
        d.cogs,
        d.gross_profit,
        d.cash_from_sales,
        d.due_collected,
        d.new_due,
        d.shortage,
      ]);
      jsonPayload = rep.dailyBreakdown;
    }

    if (format === "json") {
      return NextResponse.json({ table, rows: jsonPayload });
    }

    return new NextResponse(toCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/export/feed error:", err);
    return NextResponse.json({ error: "Failed to generate live feed" }, { status: 500 });
  }
}
