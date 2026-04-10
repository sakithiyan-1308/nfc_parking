"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase-client";
import { getActionColor, getActionEmoji } from "@/lib/parking-utils";
import type { GateLog } from "@/lib/types";

export default function LogsPage() {
  const [logs, setLogs] = useState<GateLog[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("gate_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);

    if (filter !== "ALL") {
      query = query.eq("action", filter);
    }

    const { data } = await query;
    setLogs((data as GateLog[]) || []);
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    fetchLogs();

    const channel = supabase
      .channel("logs-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "gate_logs" },
        () => fetchLogs()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchLogs]);

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-white">📋 Gate Logs</h1>
        <p className="text-sm text-gray-500 mt-1">Every gate interaction — live feed</p>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        {["ALL", "ENTRY", "EXIT", "DENIED"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? "bg-green-500/20 text-green-400 border border-green-500/30"
                : "bg-gray-800 text-gray-400 border border-gray-700 hover:text-gray-200"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Log feed */}
      {loading ? (
        <div className="text-center py-16 text-gray-500">Loading…</div>
      ) : (
        <div className="rounded-xl border border-gray-800 bg-gray-900/50 divide-y divide-gray-800">
          {logs.length === 0 ? (
            <p className="p-10 text-center text-gray-600">No gate logs yet</p>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className={`flex items-center gap-4 px-5 py-3 text-sm transition-colors ${
                  log.result === "GRANTED"
                    ? "hover:bg-green-500/5"
                    : "hover:bg-red-500/5"
                }`}
              >
                <span className="text-base flex-shrink-0">{getActionEmoji(log.action)}</span>

                <span
                  className={`font-bold w-16 flex-shrink-0 ${getActionColor(log.action)}`}
                >
                  {log.action}
                </span>

                <span className="font-mono text-xs text-gray-400 w-32 truncate flex-shrink-0">
                  {log.card_uid ?? "—"}
                </span>

                <span className="text-gray-300 flex-1 truncate">{log.reason ?? ""}</span>

                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium flex-shrink-0 ${
                    log.result === "GRANTED"
                      ? "bg-green-500/20 text-green-400"
                      : "bg-red-500/20 text-red-400"
                  }`}
                >
                  {log.result}
                </span>

                <span className="text-gray-600 text-xs tabular-nums flex-shrink-0 w-32 text-right">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
