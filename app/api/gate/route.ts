// ═══════════════════════════════════════════════════════════════════
// 🅿️ GATE API ENDPOINT — ESP32 communicates with this
// ═══════════════════════════════════════════════════════════════════
//
// POST /api/gate
// Body:    { "card_uid": "A3:B2:C1:D0", "gate_id": "GATE_A" }
// Headers: X-Gate-Secret: <shared secret>
//
// Auto-detects ENTRY vs EXIT based on active session existence.
// ═══════════════════════════════════════════════════════════════════

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

// Supabase client is created lazily inside the request handler so that
// build-time static analysis does not fail when env vars are absent.
function makeSupabase(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

interface GateRequest {
  card_uid: string;
  gate_id?: string;
}

interface GateResponse {
  status: "GRANTED" | "DENIED" | "ERROR";
  action: "entry" | "exit" | "denied";
  message: string;
  car_number?: string;
  owner_name?: string;
  duration?: string;
  duration_minutes?: number;
  fee?: number;
}

export async function POST(req: NextRequest) {
  const db = makeSupabase();

  try {
    // ── 1. Authenticate ESP32 ────────────────────────────────────
    const secret = req.headers.get("X-Gate-Secret");
    if (secret !== process.env.GATE_API_SECRET) {
      console.warn("⚠️ Unauthorized gate request");
      return respond({ status: "ERROR", action: "denied", message: "Unauthorized" }, 401);
    }

    // ── 2. Parse request body ────────────────────────────────────
    const body: GateRequest = await req.json();
    const cardUID = body.card_uid?.toUpperCase()?.trim();
    const gateId = body.gate_id || "GATE_A";

    if (!cardUID) {
      return respond({ status: "ERROR", action: "denied", message: "Missing card_uid" }, 400);
    }

    console.log(`\n🔔 Gate request: card=${cardUID} gate=${gateId}`);

    // ── 3. Look up registered vehicle ────────────────────────────
    const { data: vehicle, error: vErr } = await db
      .from("registered_vehicles")
      .select("*")
      .eq("card_uid", cardUID)
      .eq("is_active", true)
      .single();

    if (vErr || !vehicle) {
      console.log(`❌ DENIED: Unregistered card ${cardUID}`);
      await logGate(db, cardUID, "DENIED", gateId, "DENIED", "Unregistered card");
      return respond({ status: "DENIED", action: "denied", message: "Unregistered vehicle" });
    }

    console.log(`✅ Vehicle found: ${vehicle.car_number} (${vehicle.owner_name})`);

    // ── 4. Check for active parking session ──────────────────────
    const { data: activeSession } = await db
      .from("parking_sessions")
      .select("*")
      .eq("card_uid", cardUID)
      .is("exit_time", null)
      .eq("status", "PARKED")
      .order("entry_time", { ascending: false })
      .limit(1)
      .single();

    if (activeSession) {
      // ════════════════════════════════════════════════
      //  EXIT FLOW — Car is leaving
      // ════════════════════════════════════════════════
      console.log("🚗 EXIT FLOW — Vehicle leaving");

      const entryTime = new Date(activeSession.entry_time);
      const exitTime = new Date();
      const diffMs = exitTime.getTime() - entryTime.getTime();
      const durationMin = Math.max(1, Math.ceil(diffMs / 60000));

      const fee = await calculateFee(db, vehicle.vehicle_type, durationMin);
      const durationStr = fmtDuration(durationMin);

      const { error: updateErr } = await db
        .from("parking_sessions")
        .update({
          exit_time: exitTime.toISOString(),
          duration_minutes: durationMin,
          fee,
          status: "COMPLETED",
        })
        .eq("id", activeSession.id);

      if (updateErr) throw updateErr;

      await logGate(
        db,
        cardUID,
        "EXIT",
        gateId,
        "GRANTED",
        `${vehicle.car_number} | ${durationStr} | ₹${fee}`
      );

      console.log(`✅ EXIT: ${vehicle.car_number} | ${durationStr} | ₹${fee}`);

      const response: GateResponse = {
        status: "GRANTED",
        action: "exit",
        message: `Goodbye! ${durationStr} — Fee: Rs.${fee}`,
        car_number: vehicle.car_number,
        owner_name: vehicle.owner_name,
        duration: durationStr,
        duration_minutes: durationMin,
        fee,
      };
      return respond(response);
    } else {
      // ════════════════════════════════════════════════
      //  ENTRY FLOW — Car is arriving
      // ════════════════════════════════════════════════
      console.log("🚗 ENTRY FLOW — Vehicle arriving");

      // Check lot capacity
      const { count: parkedCount } = await db
        .from("parking_sessions")
        .select("*", { count: "exact", head: true })
        .is("exit_time", null)
        .eq("status", "PARKED");

      const { data: config } = await db
        .from("parking_config")
        .select("total_slots")
        .limit(1)
        .single();

      const totalSlots = config?.total_slots ?? 50;
      if ((parkedCount ?? 0) >= totalSlots) {
        await logGate(db, cardUID, "DENIED", gateId, "DENIED", "Lot full");
        return respond({ status: "DENIED", action: "denied", message: "Parking lot is full" });
      }

      const { error: insertErr } = await db.from("parking_sessions").insert({
        vehicle_id: vehicle.id,
        card_uid: cardUID,
        car_number: vehicle.car_number,
        entry_time: new Date().toISOString(),
        gate_used: gateId,
        status: "PARKED",
      });

      if (insertErr) throw insertErr;

      await logGate(db, cardUID, "ENTRY", gateId, "GRANTED", vehicle.car_number);
      console.log(`✅ ENTRY: ${vehicle.car_number} (${vehicle.owner_name})`);

      const response: GateResponse = {
        status: "GRANTED",
        action: "entry",
        message: `Welcome ${vehicle.owner_name}!`,
        car_number: vehicle.car_number,
        owner_name: vehicle.owner_name,
      };
      return respond(response);
    }
  } catch (error: unknown) {
    console.error("💥 Gate API Error:", error);
    return respond({ status: "ERROR", action: "denied", message: "Internal server error" }, 500);
  }
}

// ── Fee Calculation ───────────────────────────────────────────────
async function calculateFee(
  db: SupabaseClient,
  vehicleType: string,
  durationMinutes: number
): Promise<number> {
  const { data: rate } = await db
    .from("parking_rates")
    .select("*")
    .eq("vehicle_type", vehicleType)
    .eq("is_active", true)
    .single();

  if (!rate) {
    return Math.max(10, Math.ceil(durationMinutes / 60) * 20);
  }

  const hours = Math.ceil(durationMinutes / 60);
  let fee = hours * parseFloat(rate.rate_per_hour);
  fee = Math.max(fee, parseFloat(rate.min_charge));
  fee = Math.min(fee, parseFloat(rate.max_daily_charge));
  return parseFloat(fee.toFixed(2));
}

function fmtDuration(minutes: number): string {
  if (minutes < 1) return "< 1m";
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

async function logGate(
  db: SupabaseClient,
  cardUid: string,
  action: string,
  gateId: string,
  result: string,
  reason: string
) {
  try {
    await db.from("gate_logs").insert({
      card_uid: cardUid,
      action,
      gate_id: gateId,
      result,
      reason,
      raw_payload: { card_uid: cardUid, gate_id: gateId, timestamp: new Date().toISOString() },
    });
  } catch (e) {
    console.error("Log error:", e);
  }
}

function respond(data: GateResponse | Record<string, unknown>, status = 200) {
  return NextResponse.json(data, { status });
}
