"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase-client";
import RevenueChart from "@/components/RevenueChart";
import OccupancyGauge from "@/components/OccupancyGauge";
import StatsCard from "@/components/StatsCard";
import type { RevenueDay, DashboardStats } from "@/lib/types";

export default function AnalyticsPage() {
  const [revenue, setRevenue] = useState<RevenueDay[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);

  async function fetchData() {
    setLoading(true);
    const [revRes, statsRes] = await Promise.all([
      supabase.rpc("get_revenue_by_day", { days_back: days }),
      supabase.rpc("get_dashboard_stats"),
    ]);
    setRevenue((revRes.data as RevenueDay[]) || []);
    if (statsRes.data) setStats(statsRes.data as DashboardStats);
    setLoading(false);
  }

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const totalRevenue = revenue.reduce((s, r) => s + Number(r.revenue), 0);
  const totalSessions = revenue.reduce((s, r) => s + Number(r.total_sessions), 0);
  const avgDuration =
    revenue.length > 0
      ? revenue.reduce((s, r) => s + Number(r.avg_duration), 0) / revenue.length
      : 0;

  return (
    <div className="p-6 space-y-8 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-white">📊 Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">Revenue and occupancy insights</p>
      </div>

      {/* Period selector */}
      <div className="flex gap-2">
        {[7, 14, 30].map((d) => (
          <button
            key={d}
            onClick={() => setDays(d)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              days === d
                ? "bg-green-500/20 text-green-400 border border-green-500/30"
                : "bg-gray-800 text-gray-400 border border-gray-700 hover:text-gray-200"
            }`}
          >
            {d} days
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-500">Loading analytics…</div>
      ) : (
        <>
          {/* Summary stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard
              label={`Revenue (${days}d)`}
              value={`₹${totalRevenue.toFixed(0)}`}
              sub="Completed exits"
              color="yellow"
            />
            <StatsCard
              label={`Sessions (${days}d)`}
              value={totalSessions}
              sub="Completed sessions"
              color="blue"
            />
            <StatsCard
              label="Avg Duration"
              value={avgDuration < 60
                ? `${Math.round(avgDuration)}m`
                : `${(avgDuration / 60).toFixed(1)}h`}
              sub="Per session"
              color="purple"
            />
            <StatsCard
              label="Daily Avg Revenue"
              value={`₹${days > 0 ? (totalRevenue / days).toFixed(0) : 0}`}
              sub="Per day"
              color="green"
            />
          </div>

          {/* Revenue Chart */}
          <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-6">
            <h2 className="text-base font-semibold text-white mb-4">
              Daily Revenue — Last {days} Days
            </h2>
            <RevenueChart data={revenue} />
          </div>

          {/* Occupancy + breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Occupancy gauge */}
            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-6 flex flex-col items-center justify-center">
              <h2 className="text-base font-semibold text-white mb-4 self-start">
                Current Occupancy
              </h2>
              <OccupancyGauge
                parked={stats?.currently_parked ?? 0}
                total={stats?.total_capacity ?? 50}
                pct={Math.round(stats?.occupancy_pct ?? 0)}
              />
            </div>

            {/* Vehicle type breakdown (from revenue data) */}
            <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-6">
              <h2 className="text-base font-semibold text-white mb-4">Period Summary</h2>
              <div className="space-y-3 text-sm">
                <Row label="Total Revenue" value={`₹${totalRevenue.toFixed(2)}`} />
                <Row label="Total Sessions" value={totalSessions} />
                <Row
                  label="Avg Session Duration"
                  value={
                    avgDuration < 60
                      ? `${Math.round(avgDuration)} min`
                      : `${(avgDuration / 60).toFixed(1)} hr`
                  }
                />
                <Row
                  label="Revenue per Session"
                  value={
                    totalSessions > 0
                      ? `₹${(totalRevenue / totalSessions).toFixed(2)}`
                      : "—"
                  }
                />
                <div className="pt-3 border-t border-gray-700">
                  <Row label="Currently Parked" value={`${stats?.currently_parked ?? 0} vehicles`} />
                  <Row label="Today Entries" value={stats?.today_entries ?? 0} />
                  <Row label="Today Exits" value={stats?.today_exits ?? 0} />
                  <Row
                    label="Today Revenue"
                    value={`₹${Number(stats?.today_revenue ?? 0).toFixed(2)}`}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center py-1">
      <span className="text-gray-400">{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}
