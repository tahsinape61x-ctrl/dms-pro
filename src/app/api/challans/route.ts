import { NextRequest, NextResponse } from "next/server";
import { pushSheetsEvent } from "@/lib/sheetsSync";
import { issueChallan, listChallans } from "@/lib/store";

export async function GET() {
  try {
    const challans = await listChallans();
    return NextResponse.json({ challans });
  } catch (err) {
    console.error("GET /api/challans error:", err);
    return NextResponse.json({ error: "Failed to load challans" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const challan = await issueChallan(body);
    void pushSheetsEvent("challan", challan);
    return NextResponse.json({ challan }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to issue challan";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
