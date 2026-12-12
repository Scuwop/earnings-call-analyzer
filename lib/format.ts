const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatLongDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export function formatShortDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return `${SHORT[month - 1]} ${day}, ${year}`;
}

export function formatMonth(year: number, month: number): string {
  return `${MONTHS[month - 1]} ${year}`;
}

export function formatBillions(value: number): string {
  const billions = value / 1_000_000_000;
  if (Math.abs(billions) >= 1) {
    return `$${billions.toFixed(billions >= 10 ? 1 : 2)}B`;
  }
  return `$${Math.round(value / 1_000_000)}M`;
}

export function signed(value: number): string {
  if (value > 0) return `+${value}`;
  return String(value);
}

export function methodLabel(method: string | null, model: string | null): string {
  if (method === "ai") return model ? `AI · ${model}` : "AI";
  if (method === "deterministic-fallback") return "Deterministic fallback";
  return "Not scored";
}
