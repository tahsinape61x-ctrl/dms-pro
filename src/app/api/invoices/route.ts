import { NextRequest, NextResponse } from "next/server";
import { pushSheetsEvent } from "@/lib/sheetsSync";
import { createInvoice, listInvoices } from "@/lib/store";

export async function GET() {
  try {
    const invoices = await listInvoices();
    return NextResponse.json({ invoices });
  } catch (err) {
    console.error("GET /api/invoices error:", err);
    return NextResponse.json({ error: "Failed to load invoices" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const invoice = await createInvoice(body);
    void pushSheetsEvent("invoice", invoice);
    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create invoice";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
