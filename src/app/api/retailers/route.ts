import { NextRequest, NextResponse } from "next/server";
import { pushSheetsEvent } from "@/lib/sheetsSync";
import { collectDue, createRetailer, listRetailersLedger, updateRetailer } from "@/lib/store";

export async function GET() {
  try {
    const data = await listRetailersLedger();
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/retailers error:", err);
    return NextResponse.json({ error: "Failed to load retailers" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === "collect_due") {
      const payment = await collectDue(body);
      void pushSheetsEvent("due_payment", payment);
      return NextResponse.json({ payment }, { status: 201 });
    }
    const retailer = await createRetailer(body);
    return NextResponse.json({ retailer }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save retailer action";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "Retailer ID required" }, { status: 400 });
    const retailer = await updateRetailer(id, body);
    return NextResponse.json({ retailer });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update retailer";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
