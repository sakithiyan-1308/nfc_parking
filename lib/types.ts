export interface Vehicle {
  id: string;
  card_uid: string;
  car_number: string;
  owner_name: string;
  phone: string | null;
  email: string | null;
  vehicle_type: "car" | "bike" | "truck";
  is_active: boolean;
  registered_at: string;
  updated_at: string;
}

export interface ParkingSession {
  id: string;
  vehicle_id: string | null;
  card_uid: string;
  car_number: string;
  entry_time: string;
  exit_time: string | null;
  duration_minutes: number | null;
  fee: number | null;
  gate_used: string;
  status: "PARKED" | "COMPLETED" | "CANCELLED";
  created_at: string;
  registered_vehicles?: {
    owner_name: string;
    vehicle_type: string;
    phone: string | null;
  };
}

export interface GateLog {
  id: string;
  card_uid: string | null;
  action: "ENTRY" | "EXIT" | "DENIED";
  gate_id: string;
  result: "GRANTED" | "DENIED" | "ERROR";
  reason: string | null;
  raw_payload: Record<string, unknown> | null;
  created_at: string;
}

export interface DashboardStats {
  currently_parked: number;
  today_revenue: number;
  today_entries: number;
  today_exits: number;
  total_capacity: number;
  occupancy_pct: number;
}

export interface ParkingRate {
  id: string;
  vehicle_type: string;
  rate_per_hour: number;
  min_charge: number;
  max_daily_charge: number;
  is_active: boolean;
}

export interface RevenueDay {
  day: string;
  revenue: number;
  total_sessions: number;
  avg_duration: number;
}
