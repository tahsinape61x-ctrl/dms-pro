import { NextRequest, NextResponse } from "next/server";
import { pushSheetsEvent } from "@/lib/sheetsSync";
import {
  bulkUpdateProducts,
  createProduct,
  deleteProduct,
  listProducts,
  restockProduct,
  updateProduct,
} from "@/lib/store";

export async function GET() {
  try {
    const products = await listProducts();
    return NextResponse.json({ products });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === "restock") {
      const product = await restockProduct(Number(body.id), Number(body.add_pcs ?? 0));
      void pushSheetsEvent("product", product);
      return NextResponse.json({ product });
    }
    const product = await createProduct(body);
    void pushSheetsEvent("product", product);
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save product";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === "bulk_update" && Array.isArray(body.items)) {
      const products = await bulkUpdateProducts(body.items);
      void pushSheetsEvent("product", { bulk_count: products.length });
      return NextResponse.json({ products });
    }
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "Product ID is required" }, { status: 400 });
    const product = await updateProduct(id, body);
    void pushSheetsEvent("product", product);
    return NextResponse.json({ product });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update product";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Product ID required" }, { status: 400 });
    await deleteProduct(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete product";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
