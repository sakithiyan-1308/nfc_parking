"use client";

import { useEffect, useState } from "react";
import { getElapsed } from "@/lib/parking-utils";

export default function LiveTimer({ entryTime }: { entryTime: string }) {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const id = setInterval(() => forceUpdate((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const { h, m, s } = getElapsed(entryTime);
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <span className="font-mono text-green-400 font-semibold tabular-nums">
      {pad(h)}:{pad(m)}:{pad(s)}
    </span>
  );
}
