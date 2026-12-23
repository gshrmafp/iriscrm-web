const fullINR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** ₹2,91,82,85,493 — exact value, for tooltips and tables. */
export function formatINR(value: number): string {
  return `₹${fullINR.format(value)}`;
}

/**
 * Indian short form for dashboards: ₹2.92 Cr, ₹14.5 L, ₹86.4K, ₹950.
 * Pair with `title={formatINR(v)}` so the exact amount is one hover away.
 */
export function formatINRCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const fmt = (n: number, unit: string) => `${sign}₹${Number(n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2))}${unit}`;
  if (abs >= 1e7) return fmt(abs / 1e7, " Cr");
  if (abs >= 1e5) return fmt(abs / 1e5, " L");
  if (abs >= 1e3) return fmt(abs / 1e3, "K");
  return `${sign}₹${Math.round(abs)}`;
}
