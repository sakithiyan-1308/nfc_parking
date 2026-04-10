export function formatDuration(minutes: number | null): string {
  if (!minutes || minutes < 1) return "—";
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  return `₹${amount.toFixed(2)}`;
}

export function getElapsed(entryTime: string): {
  h: number;
  m: number;
  s: number;
  totalMin: number;
} {
  const diff = Math.max(0, Date.now() - new Date(entryTime).getTime());
  return {
    h: Math.floor(diff / 3600000),
    m: Math.floor((diff % 3600000) / 60000),
    s: Math.floor((diff % 60000) / 1000),
    totalMin: Math.ceil(diff / 60000),
  };
}

const FALLBACK_RATES: Record<string, number> = {
  car: 20,
  bike: 10,
  truck: 40,
};

export function estimateFee(
  vehicleType: string = "car",
  durationMinutes: number
): number {
  const rate = FALLBACK_RATES[vehicleType] ?? 20;
  const hours = Math.ceil(durationMinutes / 60);
  return Math.max(10, hours * rate);
}

export function getStatusBadge(status: string): string {
  switch (status) {
    case "PARKED":
      return "bg-green-500/20 text-green-400 border border-green-500/30";
    case "COMPLETED":
      return "bg-gray-500/20 text-gray-400 border border-gray-500/30";
    case "CANCELLED":
      return "bg-red-500/20 text-red-400 border border-red-500/30";
    default:
      return "bg-gray-500/20 text-gray-400";
  }
}

export function getActionColor(action: string): string {
  switch (action) {
    case "ENTRY":
      return "text-green-400";
    case "EXIT":
      return "text-blue-400";
    case "DENIED":
      return "text-red-400";
    default:
      return "text-gray-400";
  }
}

export function getActionEmoji(action: string): string {
  switch (action) {
    case "ENTRY":
      return "🟢";
    case "EXIT":
      return "🔵";
    case "DENIED":
      return "🔴";
    default:
      return "⚪";
  }
}
