import { NextRequest, NextResponse } from "next/server";
import { getMonthlyReport, updateBusinessSettings } from "@/lib/store";

export async function GET(req: NextRequest) {
  try {
    const month = new URL(req.url).searchParams.get("month") || new Date().toISOString().slice(0, 7);
    const data = await getMonthlyReport(month);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/reports error:", err);
    return NextResponse.json({ error: "Failed to load reports" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const settings = await updateBusinessSettings(body);
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("PATCH /api/reports error:", err);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
