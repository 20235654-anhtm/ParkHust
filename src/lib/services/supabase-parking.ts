// Tầng tích hợp Supabase PostgreSQL theo schema nhánh feat/parking-db-demo.
// Lưu ý RLS: service_role chỉ có quyền SELECT và INSERT (không UPDATE/DELETE).
// Khi chưa cấu hình .env.local, mọi hàm tự trả về trạng thái fallback để chạy bộ nhớ RAM.

import { randomUUID } from "node:crypto";

import { PARKHUST_CONFIG } from "@/lib/config";
import { CAMPUS_PARKING_CONFIGS } from "@/lib/services/campus-gates";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { ParkingStatus } from "@/lib/status";

type DbGateState = "available" | "busy-soon" | "jammed";

type DbSwipeRow = {
  gate_id: string;
  direction: "in" | "out";
  occurred_at: string;
};

type DbCurrentParkingRow = {
  parking_id: string;
  capacity: number;
  is_demo: boolean;
  last_observed_at: string | null;
  available_spaces: number | null;
  gate_status: DbGateState | null;
  vehicles_per_minute: number | null;
  source: "simulator" | "device" | "forecast" | "unknown";
  simulated: boolean | null;
  last_report_at: string | null;
  recent_feedback: "quick" | "wait" | null;
  is_prediction: boolean | null;
  status: ParkingStatus | null;
};

type DbGateHistoryRow = {
  gate_id: string;
  recorded_at: string;
  vehicles_per_minute: number;
  gate_status: DbGateState;
};

export type SupabaseGateOverlay = {
  gateId: string;
  recordedAt: string;
  vehiclesPerMinute: number;
  gateStatus: DbGateState;
};

export type SupabaseParkingOverlay = {
  parkingId: string;
  capacity: number;
  lastObservedAt: string | null;
  availableSpaces: number | null;
  gateStatus: DbGateState | null;
  vehiclesPerMinute: number | null;
  source: "simulator" | "device" | "forecast" | "unknown";
  isPrediction: boolean;
  status: ParkingStatus | null;
  recentFeedback: "quick" | "wait" | null;
  gates: SupabaseGateOverlay[];
};

export type RecordSwipeResult = {
  persisted: boolean;
  duplicate?: boolean;
  gateId?: string;
  occupiedSpaces?: number;
  availableSpaces?: number;
  capacity?: number;
  reason?: "not-configured";
  error?: string;
};

export type RecordReportResult = {
  persisted: boolean;
  duplicate?: boolean;
  reason?: "not-configured";
  error?: string;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(value?: string): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

export function resolveDbGateId(parkingId: string, gateId?: string): string {
  if (!gateId || gateId === "gate-1") return `${parkingId}-main`;
  if (parkingId === "b" && gateId === "b-sub") return "b-side";
  return gateId;
}

const GATE_SEVERITY: Record<DbGateState, number> = {
  available: 0,
  "busy-soon": 1,
  jammed: 2,
};

function computeGateMetricsFromSwipes(params: {
  gateId: string;
  parkingId: string;
  swipes: DbSwipeRow[];
}): { vehiclesPerMinute: number; gateStatus: DbGateState } {
  const { gateId, parkingId, swipes } = params;
  const seedParking = CAMPUS_PARKING_CONFIGS.find((p) => p.id === parkingId);
  const minHeadwaySec =
    seedParking?.gates.find((g) => g.id === gateId)?.minHeadwaySec ?? 5.5;

  const incoming = swipes
    .filter((s) => s.gate_id === gateId && s.direction === "in")
    .map((s) => new Date(s.occurred_at).getTime())
    .filter((ts) => Number.isFinite(ts))
    .sort((a, b) => a - b);

  const windowMin = PARKHUST_CONFIG.gate.recentWindowMinutes;
  const vehiclesPerMinute = Number((incoming.length / windowMin).toFixed(2));

  const intervals: number[] = [];
  for (let i = 1; i < incoming.length; i++) {
    const dtSec = (incoming[i] - incoming[i - 1]) / 1000;
    if (dtSec >= 2 && dtSec <= 120) {
      intervals.push(dtSec);
    }
  }

  let gateStatus: DbGateState = "available";
  if (intervals.length >= PARKHUST_CONFIG.gate.minIntervalsForJam) {
    const avgHeadwaySec =
      intervals.reduce((sum, x) => sum + x, 0) / intervals.length;
    if (avgHeadwaySec <= minHeadwaySec * PARKHUST_CONFIG.gate.jamHeadwayMultiplier) {
      gateStatus = "jammed";
    } else if (
      avgHeadwaySec <=
      minHeadwaySec * PARKHUST_CONFIG.gate.busyHeadwayMultiplier
    ) {
      gateStatus = "busy-soon";
    }
  }

  return { vehiclesPerMinute, gateStatus };
}

export async function recordSwipeToSupabase(input: {
  id?: string;
  parkingId: string;
  gateId?: string;
  direction: "in" | "out";
  source: "simulator" | "device";
  now?: Date;
}): Promise<RecordSwipeResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { persisted: false, reason: "not-configured" };
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  try {
    const [lotRes, gatesRes] = await Promise.all([
      supabase
        .from("parking_lots")
        .select("id, capacity")
        .eq("id", input.parkingId)
        .maybeSingle(),
      supabase
        .from("parking_gates")
        .select("id, parking_id")
        .eq("parking_id", input.parkingId),
    ]);

    if (lotRes.error) throw lotRes.error;
    if (gatesRes.error) throw gatesRes.error;

    if (!lotRes.data) {
      return {
        persisted: false,
        error: `Nhà xe "${input.parkingId}" chưa có trong bảng parking_lots trên Supabase (hãy chạy supabase/seed-hust-campus.sql)`,
      };
    }

    const dbGates = (gatesRes.data ?? []) as { id: string; parking_id: string }[];
    if (dbGates.length === 0) {
      return {
        persisted: false,
        error: `Nhà xe "${input.parkingId}" chưa có cổng trong bảng parking_gates trên Supabase`,
      };
    }

    const candidateGateId = resolveDbGateId(input.parkingId, input.gateId);
    const matchedGate =
      dbGates.find((g) => g.id === candidateGateId) ?? dbGates[0];
    const gateId = matchedGate.id;

    const swipeRow: {
      id?: string;
      gate_id: string;
      direction: "in" | "out";
      occurred_at: string;
      source: "simulator" | "device";
    } = {
      gate_id: gateId,
      direction: input.direction,
      occurred_at: nowIso,
      source: input.source,
    };
    if (isValidUuid(input.id)) {
      swipeRow.id = input.id;
    }

    const insertSwipe = await supabase.from("swipe_events").insert(swipeRow);
    if (insertSwipe.error) {
      if (insertSwipe.error.code === "23505") {
        return { persisted: true, duplicate: true, gateId };
      }
      throw insertSwipe.error;
    }

    // Ghi snapshot tức thì để web cập nhật ngay, không chờ tác vụ tổng hợp theo phút
    const windowStartIso = new Date(
      now.getTime() - PARKHUST_CONFIG.gate.recentWindowMinutes * 60_000,
    ).toISOString();
    const allGateIds = dbGates.map((g) => g.id);

    const [latestStatusRes, recentSwipesRes] = await Promise.all([
      supabase
        .from("parking_status_history")
        .select("occupied_spaces")
        .eq("parking_id", input.parkingId)
        .order("recorded_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("swipe_events")
        .select("gate_id, direction, occurred_at")
        .in("gate_id", allGateIds)
        .gte("occurred_at", windowStartIso)
        .lte("occurred_at", nowIso),
    ]);

    if (latestStatusRes.error) throw latestStatusRes.error;
    if (recentSwipesRes.error) throw recentSwipesRes.error;

    const capacity = Number(lotRes.data.capacity);
    const prevOccupied = latestStatusRes.data
      ? Number(latestStatusRes.data.occupied_spaces)
      : 0;
    const delta = input.direction === "in" ? 1 : -1;
    const occupiedSpaces = Math.max(0, Math.min(capacity, prevOccupied + delta));

    const recentSwipes = (recentSwipesRes.data ?? []) as DbSwipeRow[];
    const gateSnapshots = allGateIds.map((gId) => {
      const m = computeGateMetricsFromSwipes({
        gateId: gId,
        parkingId: input.parkingId,
        swipes: recentSwipes,
      });
      return {
        gate_id: gId,
        recorded_at: nowIso,
        vehicles_per_minute: m.vehiclesPerMinute,
        gate_status: m.gateStatus,
        is_demo: false,
      };
    });

    const worstGateStatus = gateSnapshots.reduce<DbGateState>(
      (worst, row) =>
        GATE_SEVERITY[row.gate_status] > GATE_SEVERITY[worst]
          ? row.gate_status
          : worst,
      "available",
    );
    const totalVehiclesPerMin = Number(
      gateSnapshots
        .reduce((sum, row) => sum + row.vehicles_per_minute, 0)
        .toFixed(2),
    );

    const [gateInsertRes, lotInsertRes] = await Promise.all([
      supabase.from("gate_status_history").insert(gateSnapshots),
      supabase.from("parking_status_history").insert({
        parking_id: input.parkingId,
        recorded_at: nowIso,
        last_observed_at: nowIso,
        capacity,
        occupied_spaces: occupiedSpaces,
        gate_status: worstGateStatus,
        vehicles_per_minute: totalVehiclesPerMin,
        source: input.source,
      }),
    ]);

    if (gateInsertRes.error && gateInsertRes.error.code !== "23505") {
      throw gateInsertRes.error;
    }
    if (lotInsertRes.error && lotInsertRes.error.code !== "23505") {
      throw lotInsertRes.error;
    }

    return {
      persisted: true,
      gateId,
      occupiedSpaces,
      availableSpaces: capacity - occupiedSpaces,
      capacity,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[ParkHust Supabase] recordSwipeToSupabase:", message);
    return { persisted: false, error: message };
  }
}

export async function recordReportToSupabase(input: {
  sessionId?: string;
  parkingId: string;
  answer: "fast" | "slow";
  now?: Date;
}): Promise<RecordReportResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { persisted: false, reason: "not-configured" };
  }

  const now = input.now ?? new Date();
  const sessionId = isValidUuid(input.sessionId) ? input.sessionId : randomUUID();

  try {
    const { error } = await supabase.from("reports").insert({
      session_id: sessionId,
      parking_id: input.parkingId,
      feedback: input.answer === "fast" ? "quick" : "wait",
      reported_at: now.toISOString(),
      is_demo: false,
    });

    if (error) {
      if (error.code === "23505") {
        return { persisted: true, duplicate: true };
      }
      throw error;
    }

    return { persisted: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[ParkHust Supabase] recordReportToSupabase:", message);
    return { persisted: false, error: message };
  }
}

export async function fetchSupabaseParkingOverlays(
  now = new Date(),
): Promise<Map<string, SupabaseParkingOverlay> | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  try {
    const recentGateCutoffIso = new Date(
      now.getTime() - 15 * 60_000,
    ).toISOString();

    const [statusRes, gatesRes, gateHistoryRes] = await Promise.all([
      supabase.from("current_parking_status").select("*"),
      supabase.from("parking_gates").select("id, parking_id"),
      supabase
        .from("gate_status_history")
        .select("gate_id, recorded_at, vehicles_per_minute, gate_status")
        .gte("recorded_at", recentGateCutoffIso)
        .order("recorded_at", { ascending: false }),
    ]);

    if (statusRes.error) throw statusRes.error;
    if (gatesRes.error) throw gatesRes.error;
    if (gateHistoryRes.error) throw gateHistoryRes.error;

    const gateToParking = new Map<string, string>();
    for (const g of (gatesRes.data ?? []) as { id: string; parking_id: string }[]) {
      gateToParking.set(g.id, g.parking_id);
    }

    const latestGateMap = new Map<string, SupabaseGateOverlay>();
    for (const row of (gateHistoryRes.data ?? []) as DbGateHistoryRow[]) {
      if (!latestGateMap.has(row.gate_id)) {
        latestGateMap.set(row.gate_id, {
          gateId: row.gate_id,
          recordedAt: row.recorded_at,
          vehiclesPerMinute: Number(row.vehicles_per_minute),
          gateStatus: row.gate_status,
        });
      }
    }

    const gatesByParking = new Map<string, SupabaseGateOverlay[]>();
    for (const [gateId, gateOverlay] of latestGateMap.entries()) {
      const pId = gateToParking.get(gateId);
      if (!pId) continue;
      const list = gatesByParking.get(pId) ?? [];
      list.push(gateOverlay);
      gatesByParking.set(pId, list);
    }

    const result = new Map<string, SupabaseParkingOverlay>();
    for (const row of (statusRes.data ?? []) as DbCurrentParkingRow[]) {
      result.set(row.parking_id, {
        parkingId: row.parking_id,
        capacity: Number(row.capacity),
        lastObservedAt: row.last_observed_at,
        availableSpaces:
          row.available_spaces === null ? null : Number(row.available_spaces),
        gateStatus: row.gate_status,
        vehiclesPerMinute:
          row.vehicles_per_minute === null
            ? null
            : Number(row.vehicles_per_minute),
        source: row.source,
        isPrediction: Boolean(row.is_prediction),
        status: row.status,
        recentFeedback: row.recent_feedback,
        gates: gatesByParking.get(row.parking_id) ?? [],
      });
    }

    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[ParkHust Supabase] fetchSupabaseParkingOverlays:", message);
    return null;
  }
}
