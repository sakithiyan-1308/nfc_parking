"use client";

interface Props {
  parked: number;
  total: number;
  pct: number;
}

export default function OccupancyGauge({ parked, total, pct }: Props) {
  const safeTotal = total || 50;
  const safePct = Math.min(100, Math.max(0, pct));

  // SVG circle gauge
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dashoffset = circumference * (1 - safePct / 100);

  const color =
    safePct < 50
      ? "#22c55e"
      : safePct < 80
      ? "#eab308"
      : "#ef4444";

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="relative w-36 h-36">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
          {/* Background ring */}
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth="14"
          />
          {/* Progress ring */}
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="14"
            strokeDasharray={circumference}
            strokeDashoffset={dashoffset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.5s ease" }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold" style={{ color }}>{safePct}%</span>
          <span className="text-xs text-gray-500">full</span>
        </div>
      </div>
      <div className="text-center">
        <p className="text-lg font-bold text-white">{parked} / {safeTotal}</p>
        <p className="text-xs text-gray-500">slots occupied</p>
      </div>
    </div>
  );
}
