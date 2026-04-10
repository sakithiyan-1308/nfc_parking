"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase-client";
import { getActionColor, getActionEmoji } from "@/lib/parking-utils";
import StatsCard from "@/components/StatsCard";
import ActiveSessionsTable from "@/components/ActiveSessionsTable";
import type { ParkingSession, DashboardStats, GateLog } from "@/lib/types";
import { Car, TrendingUp, LogIn, LogOut } from "lucide-react";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activeSessions, setActiveSessions] = useState<ParkingSession[]>([]);
  const [recentLogs, setRecentLogs] = useState<GateLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const [statsRes, sessionsRes, logsRes] = await Promise.all([
      supabase.rpc("get_dashboard_stats"),
      supabase
        .from("parking_sessions")
        .select("*, registered_vehicles(owner_name, vehicle_type, phone)")
        .is("exit_time", null)
        .eq("status", "PARKED")
        .order("entry_time", { ascending: false }),
      supabase
        .from("gate_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(25),
    ]);

    if (statsRes.data) setStats(statsRes.data as DashboardStats);
    setActiveSessions((sessionsRes.data as ParkingSession[]) || []);
    setRecentLogs((logsRes.data as GateLog[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel("dashboard-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "parking_sessions" },
        () => fetchData()
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "gate_logs" },
        () => fetchData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-screen text-gray-500">
        Loading dashboard…
      </div>
    );
  }

  const parked = stats?.currently_parked ?? 0;
  const capacity = stats?.total_capacity ?? 50;
  const pct = stats?.occupancy_pct ?? 0;

  return (
    <div className="p-6 space-y-8 max-w-7xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">🅿️ Parking Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">Live overview — updates in real-time</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          label="Currently Parked"
          value={`${parked} / ${capacity}`}
          sub={`${pct}% occupancy`}
          color="green"
          icon={<Car className="w-4 h-4 text-green-400" />}
        />
        <StatsCard
          label="Today's Revenue"
          value={`₹${Number(stats?.today_revenue ?? 0).toFixed(0)}`}
          sub="Completed exits"
          color="yellow"
          icon={<TrendingUp className="w-4 h-4 text-yellow-400" />}
        />
        <StatsCard
          label="Today's Entries"
          value={stats?.today_entries ?? 0}
          sub="Vehicles entered"
          color="blue"
          icon={<LogIn className="w-4 h-4 text-blue-400" />}
        />
        <StatsCard
          label="Today's Exits"
          value={stats?.today_exits ?? 0}
          sub="Vehicles exited"
          color="purple"
          icon={<LogOut className="w-4 h-4 text-purple-400" />}
        />
      </div>

      {/* Active Sessions */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-3">
          🟢 Currently Parked
          <span className="ml-2 text-sm font-normal text-gray-500">({activeSessions.length})</span>
        </h2>
        <ActiveSessionsTable sessions={activeSessions} />
      </div>

      {/* Recent Gate Activity */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-3">📋 Recent Gate Activity</h2>
        <div className="rounded-xl border border-gray-800 bg-gray-900/50 divide-y divide-gray-800 max-h-96 overflow-y-auto">
          {recentLogs.length === 0 ? (
            <p className="p-6 text-center text-gray-600 text-sm">No gate activity yet</p>
          ) : (
            recentLogs.map((log) => (
              <div
                key={log.id}
                className={`flex items-center gap-3 px-4 py-3 text-sm ${
                  log.result === "GRANTED" ? "hover:bg-green-500/5" : "hover:bg-red-500/5"
                } transition-colors`}
              >
                <span className="text-base">{getActionEmoji(log.action)}</span>
                <span className="font-mono text-xs text-gray-400 w-28 truncate">
                  {log.card_uid ?? "—"}
                </span>
                <span className={`font-semibold w-14 ${getActionColor(log.action)}`}>
                  {log.action}
                </span>
                <span className="text-gray-400 flex-1 truncate">{log.reason ?? ""}</span>
                <span className="text-gray-600 text-xs tabular-nums flex-shrink-0">
                  {new Date(log.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
