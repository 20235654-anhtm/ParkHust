// Chức năng 1, 2, 4, 5 – Tầng đọc/ghi Supabase cho trạng thái nhà xe, dự đoán theo thứ/giờ và báo cáo.

import {
  DEFAULT_PARKING_HOURS,
  PARKING_LOTS,
  estimateCapacity,
  formatParkingPrice,
  formatVehicleTypes,
} from "@/lib/contracts/campus";
import {
  crowdForecast as fallbackCrowdForecast,
  lastUpdated as fallbackLastUpdated,
  parkingLots as fallbackMockLots,
} from "@/lib/mock-data";
import { RUSH_HOUR_PRESETS, getRushHourMockReports } from "@/lib/demo-state";
import { getGateSummary, getReportNote, type ParkingStatus } from "@/lib/status";
import type { ReportAnswer } from "@/lib/services/parking-report";
import {
  INFLOW_WINDOW_MS,
  MOCK_INFLOW_LAST_2_MIN,
  REPORT_WINDOW_MS,
  computeQueueSummary,
  formatCapacityUpdatedLabel,
  getMemoryInflowLast2Min,
  getMemoryLastSwipeAt,
  getMemoryQueueReports,
  getMemoryQueueReportsSince,
  getMemorySwipeDeltaSince,
} from "@/lib/services/queue-status";
import {
  getSupabaseServerConfig,
  insertSupabaseRest,
  querySupabaseRest,
} from "@/lib/supabase/server";
import type {
  CrowdForecastHourDto,
  ParkingForecastResponseDto,
  ParkingLotDto,
  ParkingsResponseDto,
} from "@/types/parking";

const CAMPUS_TO_DB_LOT_IDS: Record<string, string[]> = {
  c5: ["c5", "hust-c5"],
  c7: ["c7", "hust-c7"],
  b1: ["b1", "hust-b1"],
  b6: ["b6", "hust-b6"],
  b13: ["b13", "hust-b13"],
  "d3-d5": ["d3-d5", "hust-d3", "hust-d5"],
  "d4-6-8": ["d4-6-8", "hust-d8", "hust-d6", "hust-d4"],
  "d7-d9": ["d7-d9", "hust-d9", "hust-d7"],
};

const DAY_LABELS_VI: Record<number, string> = {
  1: "Thứ Hai",
  2: "Thứ Ba",
  3: "Thứ Tư",
  4: "Thứ Năm",
  5: "Thứ Sáu",
  6: "Thứ Bảy",
  7: "Chủ Nhật",
};

const LOT_FORECAST_FACTOR: Record<string, number> = {
  c5: 0.92,
  c7: 0.95,
  b1: 1.0,
  b6: 0.85,
  b13: 1.08,
  "d3-d5": 1.05,
  "d4-6-8": 0.98,
  "d7-d9": 0.88,
};

type DbParkingLotRow = {
  id: string;
  name: string;
  capacity: number | null;
  area_m2: number | null;
  vehicle_area_m2: number | null;
  latitude: number | null;
  longitude: number | null;
  price_text?: string | null;
  hours_text?: string | null;
  vehicles_text?: string | null;
};

type DbCurrentStatusRow = {
  parking_id: string;
  capacity: number | null;
  source: "device" | "simulator" | "forecast" | "unknown";
  last_observed_at: string | null;
  last_report_at: string | null;
  recent_feedback: "quick" | "wait" | null;
  available_spaces: number | null;
  gate_status: Exclude<ParkingStatus, "full"> | null;
  vehicles_per_minute: number | null;
  is_prediction: boolean;
  status: ParkingStatus | null;
};

type DbForecastRow = {
  parking_id: string;
  day_of_week: number;
  time_slot: string;
  avg_occupancy_rate: number;
  predicted_available: number | null;
  predicted_gate_status: Exclude<ParkingStatus, "full">;
};

type DbGateRow = {
  id: string;
  parking_id: string;
};

type DbSwipeInRow = {
  gate_id: string;
  direction?: "in" | "out";
  occurred_at: string;
};

type DbRecentReportRow = {
  session_id: string;
  parking_id: string;
  feedback: "quick" | "wait";
  reported_at: string;
};

export function getVietnamTimeParts(now = new Date()): {
  isoDow: number;
  dayLabel: string;
  hour: number;
  hhmm: string;
  halfHourSlot: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekdayIndex = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(
    pick("weekday"),
  );
  const isoDow = weekdayIndex >= 0 ? weekdayIndex + 1 : 1;
  const hourStr = pick("hour") || "07";
  const minStr = pick("minute") || "00";
  const slotMin = Number(minStr) < 30 ? "00" : "30";

  return {
    isoDow,
    dayLabel: DAY_LABELS_VI[isoDow] ?? "Thứ Hai",
    hour: Number(hourStr),
    hhmm: `${hourStr}:${minStr}`,
    halfHourSlot: `${hourStr}:${slotMin}:00`,
  };
}

function applyFeedback(
  base: ParkingStatus,
  feedback: "quick" | "wait" | null,
): ParkingStatus {
  if (base === "full" || !feedback) return base;
  if (feedback === "wait") return base === "available" ? "busy-soon" : "jammed";
  if (feedback === "quick" && base === "busy-soon") return "available";
  return base;
}

function resolveLotQueueAndInflow(params: {
  campusId: string;
  aliases: string[];
  nowMs: number;
  gateIdsByParkingId: Map<string, string[]> | null;
  inflowCountByGateId: Map<string, number> | null;
  dbRecentInSwipes: DbSwipeInRow[] | null;
  dbReportsByParkingId: Map<string, DbRecentReportRow[]> | null;
}) {
  const {
    campusId,
    aliases,
    nowMs,
    gateIdsByParkingId,
    inflowCountByGateId,
    dbRecentInSwipes,
    dbReportsByParkingId,
  } = params;

  const memoryInflow = getMemoryInflowLast2Min(campusId, nowMs);
  let inflowLast2Min =
    memoryInflow ??
    MOCK_INFLOW_LAST_2_MIN[campusId as keyof typeof MOCK_INFLOW_LAST_2_MIN] ??
    0;

  if (gateIdsByParkingId && inflowCountByGateId) {
    const gateIds = aliases.flatMap((id) => gateIdsByParkingId.get(id) ?? []);
    if (gateIds.length > 0) {
      inflowLast2Min = gateIds.reduce(
        (sum, gateId) => sum + (inflowCountByGateId.get(gateId) ?? 0),
        0,
      );
    }
  }

  const memoryReports = getMemoryQueueReports(campusId, nowMs);
  const memoryBySession = new Map(
    memoryReports.map((r) => [r.sessionId, r] as const),
  );
  const seenSessions = new Set<string>();
  const combinedReports: { status: "available" | "busy-soon" | "jammed"; reportedAt: number }[] = [];

  if (dbReportsByParkingId) {
    for (const id of aliases) {
      for (const row of dbReportsByParkingId.get(id) ?? []) {
        if (seenSessions.has(row.session_id)) continue;
        seenSessions.add(row.session_id);
        const memoryMatch = memoryBySession.get(row.session_id);
        const reportedAt = Date.parse(row.reported_at);
        if (Number.isNaN(reportedAt)) continue;
        combinedReports.push({
          status:
            memoryMatch?.status ??
            (row.feedback === "quick" ? "available" : "busy-soon"),
          reportedAt,
        });
      }
    }
  }

  for (const mem of memoryReports) {
    if (!seenSessions.has(mem.sessionId)) {
      combinedReports.push({ status: mem.status, reportedAt: mem.reportedAt });
    }
  }

  const latestInSwipeMs = dbRecentInSwipes?.reduce<number | null>((latest, row) => {
    const gateMatch = aliases.some((id) =>
      (gateIdsByParkingId?.get(id) ?? []).includes(row.gate_id),
    );
    if (!gateMatch) return latest;
    const at = Date.parse(row.occurred_at);
    if (Number.isNaN(at) || at > nowMs) return latest;
    return latest === null || at > latest ? at : latest;
  }, null) ?? null;

  return {
    inflowLast2Min,
    latestInSwipeMs,
    queue: computeQueueSummary({
      reports: combinedReports,
      inflowLast2Min,
      nowMs,
    }),
  };
}

function resolveRushHourData(params: {
  campusId: (typeof PARKING_LOTS)[number]["id"];
  aliases: string[];
  total: number;
  nowMs: number;
  rushSinceMs: number;
  gateIdsByParkingId: Map<string, string[]> | null;
  dbRecentSwipes: DbSwipeInRow[] | null;
  dbReportsByParkingId: Map<string, DbRecentReportRow[]> | null;
}) {
  const {
    campusId,
    aliases,
    total,
    nowMs,
    rushSinceMs,
    gateIdsByParkingId,
    dbRecentSwipes,
    dbReportsByParkingId,
  } = params;
  const preset = RUSH_HOUR_PRESETS[campusId];
  const minInflowTs = Math.max(rushSinceMs, nowMs - INFLOW_WINDOW_MS);
  const gateIds = gateIdsByParkingId
    ? aliases.flatMap((id) => gateIdsByParkingId.get(id) ?? [])
    : [];

  let deltaIn = 0;
  let deltaOut = 0;
  let inSwipesLast2Min = 0;
  let latestSwipeMs: number | null = null;

  if (dbRecentSwipes && gateIds.length > 0) {
    const gateSet = new Set(gateIds);
    for (const row of dbRecentSwipes) {
      if (!gateSet.has(row.gate_id)) continue;
      const at = Date.parse(row.occurred_at);
      if (Number.isNaN(at) || at < rushSinceMs || at > nowMs) continue;
      if (row.direction === "out") {
        deltaOut += 1;
      } else {
        deltaIn += 1;
        if (at >= minInflowTs) {
          inSwipesLast2Min += 1;
        }
        if (latestSwipeMs === null || at > latestSwipeMs) {
          latestSwipeMs = at;
        }
      }
    }
  } else {
    const mem = getMemorySwipeDeltaSince(campusId, rushSinceMs, nowMs);
    deltaIn = mem.inCount;
    deltaOut = mem.outCount;
    inSwipesLast2Min = mem.inCountLast2Min;
    latestSwipeMs = mem.latestSwipeMs;
  }

  const free = Math.min(total, Math.max(0, preset.free - deltaIn + deltaOut));
  const inflowLast2Min = preset.inflowLast2Min + inSwipesLast2Min;

  const memoryReports = getMemoryQueueReportsSince(
    campusId,
    rushSinceMs,
    nowMs,
  );
  const memoryBySession = new Map(
    memoryReports.map((r) => [r.sessionId, r] as const),
  );
  const seenSessions = new Set<string>();
  const combinedReports: {
    status: "available" | "busy-soon" | "jammed";
    reportedAt: number;
  }[] = [...getRushHourMockReports(campusId, nowMs)];

  if (dbReportsByParkingId) {
    for (const id of aliases) {
      for (const row of dbReportsByParkingId.get(id) ?? []) {
        if (seenSessions.has(row.session_id)) continue;
        const reportedAt = Date.parse(row.reported_at);
        if (
          Number.isNaN(reportedAt) ||
          reportedAt < rushSinceMs ||
          reportedAt > nowMs
        ) {
          continue;
        }
        seenSessions.add(row.session_id);
        const memoryMatch = memoryBySession.get(row.session_id);
        combinedReports.push({
          status:
            memoryMatch?.status ??
            (row.feedback === "quick" ? "available" : "busy-soon"),
          reportedAt,
        });
      }
    }
  }

  for (const mem of memoryReports) {
    if (!seenSessions.has(mem.sessionId)) {
      combinedReports.push({ status: mem.status, reportedAt: mem.reportedAt });
    }
  }

  return {
    free,
    inflowLast2Min,
    latestSwipeMs,
    queue: computeQueueSummary({
      reports: combinedReports,
      inflowLast2Min,
      nowMs,
    }),
  };
}

function buildRushHourParking(params: {
  campusLot: (typeof PARKING_LOTS)[number];
  free: number;
  total: number;
  inflowLast2Min: number;
  latestSwipeMs: number | null;
  rushSinceMs: number;
  queue: ParkingLotDto["queue"];
  nowMs: number;
  clockHhmm: string;
  recentFeedback: "quick" | "wait" | null;
}): ParkingLotDto {
  const {
    campusLot,
    free,
    total,
    inflowLast2Min,
    latestSwipeMs,
    rushSinceMs,
    queue,
    nowMs,
    clockHhmm,
    recentFeedback,
  } = params;
  const preset = RUSH_HOUR_PRESETS[campusLot.id];
  const rawStatus: ParkingStatus = free <= 0 ? "full" : preset.status;
  const status = applyFeedback(rawStatus, recentFeedback);
  const reportNote = !queue.isPrediction
    ? "Vừa có người báo"
    : getReportNote(status, recentFeedback);
  const updatedMs = latestSwipeMs ?? rushSinceMs;

  return {
    id: campusLot.id,
    name: campusLot.name,
    lat: campusLot.lat,
    lng: campusLot.lng,
    status,
    free,
    total,
    isPrediction: false,
    gateSummary: getGateSummary(status),
    reportNote,
    gates: [
      {
        name: "Cổng chính",
        status,
        perMinute: preset.perMinute,
      },
    ],
    inflowLast2Min,
    capacityUpdatedLabel: formatCapacityUpdatedLabel(updatedMs, clockHhmm, nowMs),
    queue,
    price: formatParkingPrice(campusLot.id),
    hours: DEFAULT_PARKING_HOURS,
    vehicles: formatVehicleTypes(campusLot.vehicleTypes),
    vehicleTypes: campusLot.vehicleTypes,
    updatedAt: new Date(updatedMs).toISOString(),
    walk: { minutes: 0, meters: 0 },
  };
}

function buildFallbackParkings(
  now = new Date(),
  mode: "default" | "rush-hour" = "default",
  rushSinceMs?: number,
): ParkingsResponseDto {
  const clock = getVietnamTimeParts(now);
  const nowMs = now.getTime();
  const effectiveRushSinceMs = rushSinceMs ?? nowMs;
  return {
    parkings: fallbackMockLots.map((lot) => {
      const campusLot = PARKING_LOTS.find((p) => p.id === lot.id)!;
      if (mode === "rush-hour") {
        const rush = resolveRushHourData({
          campusId: campusLot.id,
          aliases: CAMPUS_TO_DB_LOT_IDS[campusLot.id] ?? [campusLot.id],
          total: lot.total,
          nowMs,
          rushSinceMs: effectiveRushSinceMs,
          gateIdsByParkingId: null,
          dbRecentSwipes: null,
          dbReportsByParkingId: null,
        });
        return buildRushHourParking({
          campusLot,
          free: rush.free,
          total: lot.total,
          inflowLast2Min: rush.inflowLast2Min,
          latestSwipeMs: rush.latestSwipeMs,
          rushSinceMs: effectiveRushSinceMs,
          queue: rush.queue,
          nowMs,
          clockHhmm: clock.hhmm,
          recentFeedback: null,
        });
      }

      const inflowLast2Min =
        getMemoryInflowLast2Min(lot.id, nowMs) ?? lot.inflowLast2Min;
      const memLastSwipe = getMemoryLastSwipeAt(lot.id);
      const capacityUpdatedLabel = memLastSwipe
        ? formatCapacityUpdatedLabel(memLastSwipe, clock.hhmm, nowMs)
        : lot.capacityUpdatedLabel;
      const queue = computeQueueSummary({
        reports: getMemoryQueueReports(lot.id, nowMs).map((r) => ({
          status: r.status,
          reportedAt: r.reportedAt,
        })),
        inflowLast2Min,
        nowMs,
      });
      return {
        ...lot,
        inflowLast2Min,
        capacityUpdatedLabel,
        queue,
        updatedAt: memLastSwipe ? new Date(memLastSwipe).toISOString() : null,
      };
    }),
    lastUpdated: fallbackLastUpdated,
    predictionLabel: `Dự đoán theo ${clock.dayLabel}, ${clock.hhmm}`,
    dataSource: "local",
  };
}

/** Đọc trạng thái 8 nhà xe từ Supabase (có fallback an toàn về mock-data) */
export async function fetchParkingsFromSupabase(
  now = new Date(),
  mode: "default" | "rush-hour" = "default",
  rushSinceMs?: number,
): Promise<ParkingsResponseDto> {
  const clock = getVietnamTimeParts(now);
  const predictionLabel = `Dự đoán theo ${clock.dayLabel}, ${clock.hhmm}`;
  const effectiveRushSinceMs = rushSinceMs ?? now.getTime();

  if (!getSupabaseServerConfig()) {
    return buildFallbackParkings(now, mode, effectiveRushSinceMs);
  }

  try {
    const nowMs = now.getTime();
    const inflowSinceIso = new Date(nowMs - INFLOW_WINDOW_MS).toISOString();
    const rushSwipeSinceIso = new Date(
      Math.min(nowMs - INFLOW_WINDOW_MS, effectiveRushSinceMs),
    ).toISOString();
    const reportSinceIso = new Date(nowMs - REPORT_WINDOW_MS).toISOString();

    const [
      dbLots,
      dbStatuses,
      dbForecasts,
      dbGates,
      dbRecentInSwipes,
      dbRecentReports,
    ] = await Promise.all([
      querySupabaseRest<DbParkingLotRow>(
        "parking_lots",
        "id,name,capacity,area_m2,vehicle_area_m2,latitude,longitude",
      ),
      querySupabaseRest<DbCurrentStatusRow>(
        "current_parking_status",
        "parking_id,capacity,source,last_observed_at,last_report_at,recent_feedback,available_spaces,gate_status,vehicles_per_minute,is_prediction,status",
      ),
      querySupabaseRest<DbForecastRow>(
        "parking_forecasts",
        "parking_id,day_of_week,time_slot,avg_occupancy_rate,predicted_available,predicted_gate_status",
        {
          day_of_week: `eq.${clock.isoDow}`,
          time_slot: `eq.${clock.halfHourSlot}`,
        },
      ),
      querySupabaseRest<DbGateRow>("parking_gates", "id,parking_id").catch(
        () => null,
      ),
      mode === "rush-hour"
        ? querySupabaseRest<DbSwipeInRow>(
            "swipe_events",
            "gate_id,direction,occurred_at",
            {
              occurred_at: `gte.${rushSwipeSinceIso}`,
            },
          ).catch(() => null)
        : querySupabaseRest<DbSwipeInRow>(
            "swipe_events",
            "gate_id,occurred_at",
            {
              direction: "eq.in",
              occurred_at: `gte.${inflowSinceIso}`,
            },
          ).catch(() => null),
      querySupabaseRest<DbRecentReportRow>(
        "reports",
        "session_id,parking_id,feedback,reported_at",
        {
          reported_at: `gte.${reportSinceIso}`,
          order: "reported_at.desc",
        },
      ).catch(() => null),
    ]);

    const lotById = new Map((dbLots ?? []).map((l) => [l.id, l]));
    const statusById = new Map((dbStatuses ?? []).map((s) => [s.parking_id, s]));
    const forecastById = new Map((dbForecasts ?? []).map((f) => [f.parking_id, f]));

    const gateIdsByParkingId = dbGates
      ? dbGates.reduce((map, row) => {
          const list = map.get(row.parking_id) ?? [];
          list.push(row.id);
          map.set(row.parking_id, list);
          return map;
        }, new Map<string, string[]>())
      : null;

    const inflowCountByGateId = dbRecentInSwipes
      ? dbRecentInSwipes.reduce((map, row) => {
          const at = Date.parse(row.occurred_at);
          if (!Number.isNaN(at) && at <= nowMs) {
            map.set(row.gate_id, (map.get(row.gate_id) ?? 0) + 1);
          }
          return map;
        }, new Map<string, number>())
      : null;

    const dbReportsByParkingId = dbRecentReports
      ? dbRecentReports.reduce((map, row) => {
          const list = map.get(row.parking_id) ?? [];
          list.push(row);
          map.set(row.parking_id, list);
          return map;
        }, new Map<string, DbRecentReportRow[]>())
      : null;

    let resolvedCount = 0;
    let fallbackCount = 0;

    const parkings: ParkingLotDto[] = PARKING_LOTS.map((campusLot) => {
      const aliases = CAMPUS_TO_DB_LOT_IDS[campusLot.id] ?? [campusLot.id];
      const { inflowLast2Min, latestInSwipeMs, queue } = resolveLotQueueAndInflow({
        campusId: campusLot.id,
        aliases,
        nowMs,
        gateIdsByParkingId,
        inflowCountByGateId,
        dbRecentInSwipes,
        dbReportsByParkingId,
      });
      const matchedId =
        aliases.find((id) => {
          const st = statusById.get(id);
          const fc = forecastById.get(id);
          return (
            (st && st.source !== "unknown" && st.available_spaces !== null) ||
            fc !== undefined
          );
        }) ?? aliases.find((id) => lotById.has(id));

      const dbLot = matchedId ? lotById.get(matchedId) : undefined;
      const dbStatus = matchedId ? statusById.get(matchedId) : undefined;
      const dbForecast = matchedId ? forecastById.get(matchedId) : undefined;

      const total =
        dbLot?.capacity ??
        (dbLot?.area_m2
          ? Math.floor(dbLot.area_m2 / (dbLot.vehicle_area_m2 || 2.5))
          : estimateCapacity(campusLot.areaM2));
      const lat = campusLot.lat;
      const lng = campusLot.lng;
      const name = campusLot.name;

      if (mode === "rush-hour") {
        resolvedCount += 1;
        const dbReportMs = dbStatus?.last_report_at
          ? Date.parse(dbStatus.last_report_at)
          : 0;
        const recentFeedback =
          dbReportMs >= effectiveRushSinceMs
            ? (dbStatus?.recent_feedback ?? null)
            : null;
        const rush = resolveRushHourData({
          campusId: campusLot.id,
          aliases,
          total,
          nowMs,
          rushSinceMs: effectiveRushSinceMs,
          gateIdsByParkingId,
          dbRecentSwipes: dbRecentInSwipes,
          dbReportsByParkingId,
        });
        return buildRushHourParking({
          campusLot,
          free: rush.free,
          total,
          inflowLast2Min: rush.inflowLast2Min,
          latestSwipeMs: rush.latestSwipeMs,
          rushSinceMs: effectiveRushSinceMs,
          queue: rush.queue,
          nowMs,
          clockHhmm: clock.hhmm,
          recentFeedback,
        });
      }

      const hasFreshDevice =
        dbStatus !== undefined &&
        (dbStatus.source === "device" || dbStatus.source === "simulator") &&
        dbStatus.available_spaces !== null;
      const recentFeedback = dbStatus?.recent_feedback ?? null;

      if (hasFreshDevice && dbStatus) {
        resolvedCount += 1;
        const free = Math.max(0, dbStatus.available_spaces ?? 0);
        const rawStatus: ParkingStatus =
          free <= 0
            ? "full"
            : (dbStatus.status ?? dbStatus.gate_status ?? "available");
        const status = applyFeedback(rawStatus, recentFeedback);
        const perMinute = Math.round(dbStatus.vehicles_per_minute ?? 0);

        const memLastSwipe = getMemoryLastSwipeAt(campusLot.id);
        const lastObsMs = dbStatus.last_observed_at
          ? Date.parse(dbStatus.last_observed_at)
          : 0;
        const latestMs = Math.max(
          lastObsMs || 0,
          latestInSwipeMs ?? 0,
          memLastSwipe ?? 0,
        );
        const capacityUpdatedLabel = formatCapacityUpdatedLabel(
          latestMs > 0 ? latestMs : null,
          clock.hhmm,
          nowMs,
        );

        return {
          id: campusLot.id,
          name,
          lat,
          lng,
          status,
          free,
          total,
          isPrediction: false,
          gateSummary: getGateSummary(status),
          reportNote: getReportNote(status, recentFeedback),
          gates: [
            {
              name: "Cổng chính",
              status,
              perMinute,
            },
          ],
          inflowLast2Min,
          capacityUpdatedLabel,
          queue,
          price: formatParkingPrice(campusLot.id),
          hours: DEFAULT_PARKING_HOURS,
          vehicles: formatVehicleTypes(campusLot.vehicleTypes),
          vehicleTypes: campusLot.vehicleTypes,
          updatedAt: dbStatus.last_observed_at,
          walk: { minutes: 0, meters: 0 },
        };
      }

      if (dbForecast) {
        resolvedCount += 1;
        const free = Math.max(
          0,
          dbForecast.predicted_available ??
            Math.round(total * (1 - dbForecast.avg_occupancy_rate)),
        );
        const rawStatus: ParkingStatus =
          free <= 0 ? "full" : dbForecast.predicted_gate_status;
        const status = applyFeedback(rawStatus, recentFeedback);

        const memLastSwipe = getMemoryLastSwipeAt(campusLot.id);
        const latestMs = Math.max(latestInSwipeMs ?? 0, memLastSwipe ?? 0);
        const capacityUpdatedLabel = formatCapacityUpdatedLabel(
          latestMs > 0 ? latestMs : null,
          clock.hhmm,
          nowMs,
        );

        return {
          id: campusLot.id,
          name,
          lat,
          lng,
          status,
          free,
          total,
          isPrediction: recentFeedback === null,
          gateSummary: getGateSummary(status),
          reportNote: getReportNote(status, recentFeedback),
          gates: [
            {
              name: "Cổng chính",
              status,
              perMinute: 0,
            },
          ],
          inflowLast2Min,
          capacityUpdatedLabel,
          queue,
          price: formatParkingPrice(campusLot.id),
          hours: DEFAULT_PARKING_HOURS,
          vehicles: formatVehicleTypes(campusLot.vehicleTypes),
          vehicleTypes: campusLot.vehicleTypes,
          updatedAt: dbStatus?.last_report_at ?? null,
          walk: { minutes: 0, meters: 0 },
        };
      }

      fallbackCount += 1;
      const mockLot = fallbackMockLots.find((m) => m.id === campusLot.id);
      const memLastSwipe = getMemoryLastSwipeAt(campusLot.id);
      const latestMs = Math.max(latestInSwipeMs ?? 0, memLastSwipe ?? 0);
      const capacityUpdatedLabel =
        latestMs > 0
          ? formatCapacityUpdatedLabel(latestMs, clock.hhmm, nowMs)
          : (mockLot?.capacityUpdatedLabel ?? `Cập nhật lúc ${clock.hhmm}`);

      return {
        ...(mockLot ?? {
          id: campusLot.id,
          name,
          lat,
          lng,
          status: "available" as const,
          free: Math.round(total * 0.5),
          total,
          isPrediction: true,
          gateSummary: getGateSummary("available"),
          reportNote: "",
          gates: [],
          inflowLast2Min,
          capacityUpdatedLabel,
          queue,
          price: formatParkingPrice(campusLot.id),
          hours: DEFAULT_PARKING_HOURS,
          vehicles: formatVehicleTypes(campusLot.vehicleTypes),
          vehicleTypes: campusLot.vehicleTypes,
          walk: { minutes: 0, meters: 0 },
        }),
        name,
        lat,
        lng,
        inflowLast2Min,
        capacityUpdatedLabel,
        queue,
        updatedAt: latestMs > 0 ? new Date(latestMs).toISOString() : null,
      };
    });

    const dataSource =
      fallbackCount === 0
        ? "supabase"
        : resolvedCount > 0
          ? "supabase+fallback"
          : "local";

    return {
      parkings,
      lastUpdated: clock.hhmm,
      predictionLabel,
      dataSource,
    };
  } catch {
    return buildFallbackParkings(now, mode);
  }
}

function buildFallbackForecastHours(
  parkingId: string,
  dayOfWeek: number,
): CrowdForecastHourDto[] {
  const lotFactor = LOT_FORECAST_FACTOR[parkingId] ?? 1.0;
  const weekendFactor = dayOfWeek === 6 || dayOfWeek === 7 ? 0.38 : 1.0;
  return fallbackCrowdForecast.hours.map((item) => ({
    hour: item.hour,
    level: Math.min(
      100,
      Math.max(8, Math.round(item.level * lotFactor * weekendFactor)),
    ),
  }));
}

/** Chức năng 5: Đọc mức đông dự đoán theo thứ trong tuần & khung giờ cho một nhà xe */
export async function fetchParkingForecastFromSupabase(params: {
  parkingId: string;
  dayOfWeek?: number;
  now?: Date;
}): Promise<ParkingForecastResponseDto | null> {
  const validLot = PARKING_LOTS.some((p) => p.id === params.parkingId);
  if (!validLot) return null;

  const now = params.now ?? new Date();
  const clock = getVietnamTimeParts(now);
  const targetDow =
    params.dayOfWeek && params.dayOfWeek >= 1 && params.dayOfWeek <= 7
      ? params.dayOfWeek
      : clock.isoDow;
  const dayLabel = DAY_LABELS_VI[targetDow] ?? clock.dayLabel;
  const predictionLabel = `Dự đoán theo ${dayLabel}, ${clock.hhmm}`;

  if (!getSupabaseServerConfig()) {
    return {
      parkingId: params.parkingId,
      dayOfWeek: targetDow,
      dayLabel,
      isPrediction: true,
      currentHour: clock.hour,
      predictionLabel,
      hours: buildFallbackForecastHours(params.parkingId, targetDow),
      dataSource: "local",
    };
  }

  try {
    const aliases = CAMPUS_TO_DB_LOT_IDS[params.parkingId] ?? [params.parkingId];
    const [dbForecasts, dbStatuses] = await Promise.all([
      querySupabaseRest<DbForecastRow>(
        "parking_forecasts",
        "parking_id,day_of_week,time_slot,avg_occupancy_rate,predicted_available,predicted_gate_status",
        {
          day_of_week: `eq.${targetDow}`,
        },
      ),
      querySupabaseRest<DbCurrentStatusRow>(
        "current_parking_status",
        "parking_id,source,recent_feedback",
      ),
    ]);

    const lotForecasts = (dbForecasts ?? []).filter((f) =>
      aliases.includes(f.parking_id),
    );
    const lotStatus = (dbStatuses ?? []).find((s) =>
      aliases.includes(s.parking_id),
    );
    const hasFreshReport =
      lotStatus !== undefined &&
      (lotStatus.source === "device" ||
        lotStatus.source === "simulator" ||
        lotStatus.recent_feedback !== null);

    if (lotForecasts.length === 0) {
      return {
        parkingId: params.parkingId,
        dayOfWeek: targetDow,
        dayLabel,
        isPrediction: !hasFreshReport,
        currentHour: clock.hour,
        predictionLabel,
        hours: buildFallbackForecastHours(params.parkingId, targetDow),
        dataSource: "local",
      };
    }

    const byHour = new Map<number, number[]>();
    for (const row of lotForecasts) {
      const hour = Number(row.time_slot.split(":")[0]);
      if (Number.isNaN(hour)) continue;
      const list = byHour.get(hour) ?? [];
      list.push(Math.round(row.avg_occupancy_rate * 100));
      byHour.set(hour, list);
    }

    const hours: CrowdForecastHourDto[] = [];
    for (let hour = 6; hour <= 19; hour += 1) {
      const samples = byHour.get(hour);
      if (samples && samples.length > 0) {
        const avg = Math.round(
          samples.reduce((sum, v) => sum + v, 0) / samples.length,
        );
        hours.push({ hour, level: Math.min(100, Math.max(0, avg)) });
      }
    }

    return {
      parkingId: params.parkingId,
      dayOfWeek: targetDow,
      dayLabel,
      isPrediction: !hasFreshReport,
      currentHour: clock.hour,
      predictionLabel,
      hours:
        hours.length > 0
          ? hours
          : buildFallbackForecastHours(params.parkingId, targetDow),
      dataSource: "supabase",
    };
  } catch {
    return {
      parkingId: params.parkingId,
      dayOfWeek: targetDow,
      dayLabel,
      isPrediction: true,
      currentHour: clock.hour,
      predictionLabel,
      hours: buildFallbackForecastHours(params.parkingId, targetDow),
      dataSource: "local",
    };
  }
}

/** Chức năng 4: Ghi báo cáo 1 chạm vào Supabase */
export async function insertParkingReport(params: {
  sessionId?: string;
  parkingId: string;
  answer: ReportAnswer;
}): Promise<{ savedToDb: boolean }> {
  if (!getSupabaseServerConfig()) {
    return { savedToDb: false };
  }

  try {
    const aliases = CAMPUS_TO_DB_LOT_IDS[params.parkingId] ?? [params.parkingId];
    const existingLots = await querySupabaseRest<{ id: string }>(
      "parking_lots",
      "id",
      { id: `in.(${aliases.join(",")})` },
    ).catch(() => null);
    const existingIds = new Set((existingLots ?? []).map((row) => row.id));
    const dbParkingId =
      aliases.find((id) => existingIds.has(id)) ??
      aliases[0];
    const feedback =
      params.answer === "fast" || params.answer === "available" ? "quick" : "wait";
    const saved = await insertSupabaseRest("reports", {
      session_id: params.sessionId ?? crypto.randomUUID(),
      parking_id: dbParkingId,
      feedback,
      reported_at: new Date().toISOString(),
      is_demo: false,
    });
    return { savedToDb: saved };
  } catch {
    return { savedToDb: false };
  }
}
