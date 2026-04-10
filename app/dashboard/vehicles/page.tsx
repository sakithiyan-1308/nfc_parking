"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase-client";
import type { Vehicle } from "@/lib/types";
import { Search, Plus, Power } from "lucide-react";

const EMPTY_FORM = {
  card_uid: "",
  car_number: "",
  owner_name: "",
  phone: "",
  email: "",
  vehicle_type: "car" as "car" | "bike" | "truck",
};

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [showForm, setShowForm] = useState(false);

  const fetchVehicles = useCallback(async () => {
    let query = supabase
      .from("registered_vehicles")
      .select("*")
      .order("registered_at", { ascending: false });

    if (search.trim()) {
      query = query.or(
        `car_number.ilike.%${search}%,owner_name.ilike.%${search}%,card_uid.ilike.%${search}%`
      );
    }

    const { data } = await query;
    setVehicles((data as Vehicle[]) || []);
  }, [search]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const { error } = await supabase.from("registered_vehicles").insert({
      card_uid: form.card_uid.toUpperCase().trim(),
      car_number: form.car_number.toUpperCase().trim(),
      owner_name: form.owner_name.trim(),
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      vehicle_type: form.vehicle_type,
    });

    setSaving(false);

    if (error) {
      const msg =
        error.code === "23505"
          ? "Card UID already registered!"
          : error.message;
      setMessage({ text: `❌ ${msg}`, ok: false });
    } else {
      setMessage({ text: "✅ Vehicle registered successfully!", ok: true });
      setForm(EMPTY_FORM);
      setShowForm(false);
      fetchVehicles();
    }
  }

  async function toggleActive(id: string, current: boolean) {
    await supabase
      .from("registered_vehicles")
      .update({ is_active: !current, updated_at: new Date().toISOString() })
      .eq("id", id);
    fetchVehicles();
  }

  const field = (
    label: string,
    key: keyof typeof EMPTY_FORM,
    props: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {}
  ) => (
    <div>
      <label className="block text-xs text-gray-400 mb-1">{label}</label>
      <input
        className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm
                   text-gray-100 placeholder-gray-600 focus:border-green-500 focus:outline-none"
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        {...props}
      />
    </div>
  );

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">🚗 Vehicle Management</h1>
          <p className="text-sm text-gray-500 mt-1">Register NFC cards to car numbers</p>
        </div>
        <button
          onClick={() => { setShowForm(!showForm); setMessage(null); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-500
                     text-white text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Register Vehicle
        </button>
      </div>

      {/* Registration Form */}
      {showForm && (
        <div className="rounded-xl border border-gray-700 bg-gray-900/70 p-6">
          <h2 className="text-base font-semibold text-white mb-4">New Vehicle</h2>

          {message && (
            <div
              className={`mb-4 p-3 rounded-lg text-sm ${
                message.ok
                  ? "bg-green-900/30 text-green-300 border border-green-800"
                  : "bg-red-900/30 text-red-300 border border-red-800"
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field("Card UID *", "card_uid", {
              required: true,
              placeholder: "A3:B2:C1:D0",
              className:
                "w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm font-mono text-gray-100 placeholder-gray-600 focus:border-green-500 focus:outline-none",
            })}
            {field("Car Number *", "car_number", {
              required: true,
              placeholder: "TN 39 AB 1234",
            })}
            {field("Owner Name *", "owner_name", {
              required: true,
              placeholder: "Saki Tanaka",
            })}
            {field("Phone", "phone", { placeholder: "+91 99999 00000" })}
            {field("Email", "email", { type: "email", placeholder: "owner@example.com" })}

            <div>
              <label className="block text-xs text-gray-400 mb-1">Vehicle Type *</label>
              <select
                required
                value={form.vehicle_type}
                onChange={(e) =>
                  setForm({ ...form, vehicle_type: e.target.value as "car" | "bike" | "truck" })
                }
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm
                           text-gray-100 focus:border-green-500 focus:outline-none"
              >
                <option value="car">Car — ₹20/hr</option>
                <option value="bike">Bike — ₹10/hr</option>
                <option value="truck">Truck — ₹40/hr</option>
              </select>
            </div>

            <div className="col-span-full flex gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 rounded-lg bg-green-600 hover:bg-green-500 disabled:opacity-50
                           text-white text-sm font-medium transition-colors"
              >
                {saving ? "Saving…" : "Register"}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-6 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300
                           text-sm font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input
          type="text"
          placeholder="Search vehicles…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-sm
                     text-gray-100 placeholder-gray-500 focus:border-green-500 focus:outline-none"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-gray-800">
        <table className="w-full text-sm">
          <thead className="bg-gray-800/70">
            <tr>
              <th className="px-4 py-3 text-left text-gray-400 font-medium">Card UID</th>
              <th className="px-4 py-3 text-left text-gray-400 font-medium">Car Number</th>
              <th className="px-4 py-3 text-left text-gray-400 font-medium">Owner</th>
              <th className="px-4 py-3 text-left text-gray-400 font-medium">Type</th>
              <th className="px-4 py-3 text-left text-gray-400 font-medium">Phone</th>
              <th className="px-4 py-3 text-left text-gray-400 font-medium">Registered</th>
              <th className="px-4 py-3 text-left text-gray-400 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-gray-600">
                  No vehicles registered yet
                </td>
              </tr>
            ) : (
              vehicles.map((v, i) => (
                <tr
                  key={v.id}
                  className={`border-t border-gray-800 hover:bg-gray-800/40 transition-colors ${
                    i % 2 === 0 ? "" : "bg-gray-900/30"
                  } ${!v.is_active ? "opacity-50" : ""}`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">{v.card_uid}</td>
                  <td className="px-4 py-3 font-mono font-bold text-white">{v.car_number}</td>
                  <td className="px-4 py-3 text-gray-300">{v.owner_name}</td>
                  <td className="px-4 py-3">
                    <span className="capitalize px-2 py-0.5 rounded text-xs bg-gray-700 text-gray-300">
                      {v.vehicle_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400">{v.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {new Date(v.registered_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(v.id, v.is_active)}
                      title={v.is_active ? "Deactivate" : "Activate"}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        v.is_active
                          ? "bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30"
                          : "bg-gray-700 text-gray-400 hover:bg-green-500/20 hover:text-green-400"
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {v.is_active ? "Active" : "Inactive"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
