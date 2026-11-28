import { NextRequest, NextResponse } from "next/server";
import { pushSheetsEvent } from "@/lib/sheetsSync";
import { createSettlement, listSettlements } from "@/lib/store";

export async function GET() {
  try {
    const data = await listSettlements();
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/settlements error:", err);
    return NextResponse.json({ error: "Failed to load settlements" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const settlement = await createSettlement(body);
    void pushSheetsEvent("settlement", settlement);
    return NextResponse.json({ settlement }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save settlement";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
