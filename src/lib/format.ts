export function formatCurrency(amount: number, currency = "৳"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency}${safe.toLocaleString("en-US", {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function pcsToBundleText(totalPcs: number, bundleSize: number): string {
  const safePcs = Math.max(0, Math.floor(totalPcs || 0));
  const safeSize = Math.max(1, Math.floor(bundleSize || 1));
  const bundles = Math.floor(safePcs / safeSize);
  const loose = safePcs % safeSize;
  if (bundles === 0) return `${loose} pcs`;
  if (loose === 0) return `${bundles} bdl`;
  return `${bundles} bdl + ${loose} pcs`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
