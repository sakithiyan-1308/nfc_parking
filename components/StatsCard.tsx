interface StatsCardProps {
  label: string;
  value: React.ReactNode;
  sub?: string;
  color?: "green" | "yellow" | "blue" | "purple" | "red";
  icon?: React.ReactNode;
}

const COLOR_MAP: Record<string, string> = {
  green: "border-green-500/30 bg-green-500/5",
  yellow: "border-yellow-500/30 bg-yellow-500/5",
  blue: "border-blue-500/30 bg-blue-500/5",
  purple: "border-purple-500/30 bg-purple-500/5",
  red: "border-red-500/30 bg-red-500/5",
};

const VALUE_COLOR: Record<string, string> = {
  green: "text-green-300",
  yellow: "text-yellow-300",
  blue: "text-blue-300",
  purple: "text-purple-300",
  red: "text-red-300",
};

export default function StatsCard({ label, value, sub, color = "green", icon }: StatsCardProps) {
  return (
    <div className={`rounded-xl border p-5 ${COLOR_MAP[color]}`}>
      <div className="flex items-start justify-between">
        <p className="text-sm text-gray-400">{label}</p>
        {icon && <span className="opacity-60">{icon}</span>}
      </div>
      <p className={`text-2xl font-bold mt-2 ${VALUE_COLOR[color]}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
    </div>
  );
}
