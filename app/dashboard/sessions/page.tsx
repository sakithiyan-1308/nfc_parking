"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase-client";
import { formatDuration, formatCurrency, getStatusBadge } from "@/lib/parking-utils";
import type { ParkingSession } from "@/lib/types";
import { Search } from "lucide-react";

export default function SessionsPage() {
  const [sessions, setSessions] = useState<ParkingSession[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);

  async function fetchSessions() {
    setLoading(true);
    let query = supabase
      .from("parking_sessions")
      .select("*, registered_vehicles(owner_name, vehicle_type)")
      .order("entry_time", { ascending: false })
      .limit(200);

    if (statusFilter !== "ALL") {
      query = query.eq("status", statusFilter);
    }

    const { data } = await query;
    let rows = (data as ParkingSession[]) || [];

    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (s) =>
          s.car_number.toLowerCase().includes(q) ||
          s.card_uid.toLowerCase().includes(q) ||
          s.registered_vehicles?.owner_name?.toLowerCase().includes(q)
      );
    }

    setSessions(rows);
    setLoading(false);
  }

  useEffect(() => {
    fetchSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter]);

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div>
        <h1 className="text-2xl font-bold text-white">📋 Session History</h1>
        <p className="text-sm text-gray-500 mt-1">All parking sessions</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search car number, owner, card UID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-sm
                       text-gray-100 placeholder-gray-500 focus:border-green-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          {["ALL", "PARKED", "COMPLETED", "CANCELLED"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                statusFilter === s
                  ? "bg-green-500/20 text-green-400 border border-green-500/30"
                  : "bg-gray-800 text-gray-400 border border-gray-700 hover:text-gray-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-16 text-gray-500">Loading…</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-800/70">
              <tr>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Car</th>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Owner</th>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Type</th>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Entry</th>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Exit</th>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Duration</th>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Fee</th>
                <th className="px-4 py-3 text-left text-gray-400 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-gray-600">
                    No sessions found
                  </td>
                </tr>
              ) : (
                sessions.map((s, i) => (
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
                        {s.registered_vehicles?.vehicle_type ?? "car"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 tabular-nums text-xs">
                      {new Date(s.entry_time).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-gray-400 tabular-nums text-xs">
                      {s.exit_time ? new Date(s.exit_time).toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-300">
                      {formatDuration(s.duration_minutes)}
                    </td>
                    <td className="px-4 py-3 text-yellow-400 font-semibold">
                      {formatCurrency(s.fee)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadge(s.status)}`}>
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
