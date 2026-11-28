import { getDb } from "@/lib/db";
import { getSupabaseClient } from "@/lib/supabase";

async function getWebhookUrl(): Promise<string> {
  if (process.env.GOOGLE_SHEETS_WEBHOOK_URL) {
    return process.env.GOOGLE_SHEETS_WEBHOOK_URL.trim();
  }
  try {
    const sb = getSupabaseClient();
    if (sb) {
      const { data } = await sb
        .from("settings")
        .select("value")
        .eq("key", "sheets_webhook_url")
        .maybeSingle();
      return String(data?.value ?? "").trim();
    }
    const db = getDb();
    const row = db
      .prepare("SELECT value FROM settings WHERE key = 'sheets_webhook_url'")
      .get() as { value?: string } | undefined;
    return String(row?.value ?? "").trim();
  } catch {
    return "";
  }
}

/**
 * Fires a best-effort JSON POST to the user's Google Apps Script Web App URL
 * so Google Sheets receives live row updates without slowing down DMS actions.
 */
export async function pushSheetsEvent(
  event: "product" | "challan" | "invoice" | "due_payment" | "settlement",
  data: unknown
): Promise<void> {
  try {
    const url = await getWebhookUrl();
    if (!url || !url.startsWith("http")) return;

    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event,
        timestamp: new Date().toISOString(),
        data,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Never block core DMS transactions if external Google webhook is unreachable
  }
}
