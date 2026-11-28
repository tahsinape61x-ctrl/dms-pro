import { NextRequest, NextResponse } from "next/server";
import { createSr, listSrsWithStats, updateSr } from "@/lib/store";

export async function GET() {
  try {
    const srs = await listSrsWithStats();
    return NextResponse.json({ srs });
  } catch (err) {
    console.error("GET /api/srs error:", err);
    return NextResponse.json({ error: "Failed to load sales reps" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sr = await createSr(body);
    return NextResponse.json({ sr }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create SR";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "SR ID is required" }, { status: 400 });
    const sr = await updateSr(id, body);
    return NextResponse.json({ sr });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update SR";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
