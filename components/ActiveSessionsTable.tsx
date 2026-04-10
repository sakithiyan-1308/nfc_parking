"use client";

import LiveTimer from "./LiveTimer";
import { estimateFee } from "@/lib/parking-utils";
import type { ParkingSession } from "@/lib/types";

interface Props {
  sessions: ParkingSession[];
}

export default function ActiveSessionsTable({ sessions }: Props) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-10 text-center text-gray-500">
        No vehicles currently parked
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-800">
      <table className="w-full text-sm">
        <thead className="bg-gray-800/70">
          <tr>
            <th className="px-4 py-3 text-left text-gray-400 font-medium">Car Number</th>
            <th className="px-4 py-3 text-left text-gray-400 font-medium">Owner</th>
            <th className="px-4 py-3 text-left text-gray-400 font-medium">Type</th>
            <th className="px-4 py-3 text-left text-gray-400 font-medium">Entry Time</th>
            <th className="px-4 py-3 text-left text-gray-400 font-medium">Duration (Live)</th>
            <th className="px-4 py-3 text-left text-gray-400 font-medium">Est. Fee</th>
            <th className="px-4 py-3 text-left text-gray-400 font-medium">Gate</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s, i) => {
            const vt = s.registered_vehicles?.vehicle_type ?? "car";
            const entryDate = new Date(s.entry_time);
            const diffMin = Math.ceil((Date.now() - entryDate.getTime()) / 60000);
            const estFee = estimateFee(vt, diffMin);

            return (
              <tr
                key={s.id}
                className={`border-t border-gray-800 hover:bg-gray-800/40 transition-colors ${
                  i % 2 === 0 ? "" : "bg-gray-900/30"
                }`}
              >
                <td className="px-4 py-3 font-mono font-bold text-white">{s.car_number}</td>
                <td className="px-4 py-3 text-gray-300">
                  {s.registered_vehicles?.owner_name ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <span className="capitalize px-2 py-0.5 rounded text-xs bg-gray-700 text-gray-300">
                    {vt}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-400 tabular-nums">
                  {entryDate.toLocaleTimeString()}
                </td>
                <td className="px-4 py-3">
                  <LiveTimer entryTime={s.entry_time} />
                </td>
                <td className="px-4 py-3 text-yellow-400 font-semibold">₹{estFee}</td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{s.gate_used}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
