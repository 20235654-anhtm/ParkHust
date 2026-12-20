// Chức năng 1, 2, 4, 5 – Tầng đọc/ghi Supabase cho trạng thái nhà xe, dự đoán theo thứ/giờ, báo cáo và quẹt thẻ.

import { estimateCapacity, PARKING_LOTS } from "@/lib/contracts/campus";
import {
  crowdForecast as fallbackCrowdForecast,
  lastUpdated as fallbackLastUpdated,
  parkingLots as fallbackMockLots,
} from "@/lib/mock-data";
import type { ParkingStatus } from "@/lib/status";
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

function gateLabelFromStatus(status: ParkingStatus): string {
  if (status === "full") return "Đã đầy";
  if (status === "jammed") return "Đang tắc";
  if (status === "busy-soon") return "Hơi đông";
  return "Vào nhanh";
}

function gateSummaryFromStatus(
  status: ParkingStatus,
  feedback: "quick" | "wait" | null,
): string {
  if (status === "full") return "không nhận thêm xe";
  if (feedback === "wait") return "phải chờ lâu (báo cáo mới)";
  if (feedback === "quick") return "vào nhanh (báo cáo mới)";
  if (status === "jammed") return "đang tắc";
  if (status === "busy-soon") return "hơi đông";
  return "vào nhanh";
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

function buildFallbackParkings(now = new Date()): ParkingsResponseDto {
  const clock = getVietnamTimeParts(now);
  return {
    parkings: fallbackMockLots.map((lot) => ({
      ...lot,
      updatedAt: null,
    })),
    lastUpdated: fallbackLastUpdated,
    predictionLabel: `Dự đoán theo ${clock.dayLabel}, ${clock.hhmm}`,
    dataSource: "local",
  };
}

/** Đọc trạng thái 7 nhà xe từ Supabase (có fallback an toàn về mock-data) */
export async function fetchParkingsFromSupabase(
  now = new Date(),
): Promise<ParkingsResponseDto> {
  const clock = getVietnamTimeParts(now);
  const predictionLabel = `Dự đoán theo ${clock.dayLabel}, ${clock.hhmm}`;

  if (!getSupabaseServerConfig()) {
    return buildFallbackParkings(now);
  }

  try {
    const [dbLots, dbStatuses, dbForecasts] = await Promise.all([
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
    ]);

    const lotById = new Map((dbLots ?? []).map((l) => [l.id, l]));
    const statusById = new Map((dbStatuses ?? []).map((s) => [s.parking_id, s]));
    const forecastById = new Map((dbForecasts ?? []).map((f) => [f.parking_id, f]));

    let resolvedCount = 0;
    let fallbackCount = 0;

    const parkings: ParkingLotDto[] = PARKING_LOTS.map((campusLot) => {
      const aliases = CAMPUS_TO_DB_LOT_IDS[campusLot.id] ?? [campusLot.id];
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
      const lat = dbLot?.latitude ?? campusLot.lat;
      const lng = dbLot?.longitude ?? campusLot.lng;
      const name = dbLot?.name ?? campusLot.name;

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

        return {
          id: campusLot.id,
          name,
          lat,
          lng,
          status,
          free,
          total,
          isPrediction: false,
          gateSummary: gateSummaryFromStatus(status, recentFeedback),
          gates: [
            {
              name: "Cổng chính",
              status,
              label: gateLabelFromStatus(status),
              perMinute,
            },
          ],
          price: "3.000đ / lượt (mẫu)",
          hours: "06:00 – 21:30 (mẫu)",
          vehicles: "Xe máy, xe đạp (mẫu)",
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

        return {
          id: campusLot.id,
          name,
          lat,
          lng,
          status,
          free,
          total,
          isPrediction: recentFeedback === null,
          gateSummary: gateSummaryFromStatus(status, recentFeedback),
          gates: [
            {
              name: "Cổng chính",
              status,
              label: gateLabelFromStatus(status),
              perMinute: 0,
            },
          ],
          price: "3.000đ / lượt (mẫu)",
          hours: "06:00 – 21:30 (mẫu)",
          vehicles: "Xe máy, xe đạp (mẫu)",
          updatedAt: dbStatus?.last_report_at ?? null,
          walk: { minutes: 0, meters: 0 },
        };
      }

      fallbackCount += 1;
      const mockLot = fallbackMockLots.find((m) => m.id === campusLot.id);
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
          gateSummary: "vào nhanh",
          gates: [],
          price: "3.000đ / lượt (mẫu)",
          hours: "06:00 – 21:30 (mẫu)",
          vehicles: "Xe máy, xe đạp (mẫu)",
          walk: { minutes: 0, meters: 0 },
        }),
        name,
        lat,
        lng,
        updatedAt: null,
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
    return buildFallbackParkings(now);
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
  parkingId: string;
  answer: "fast" | "slow";
}): Promise<{ savedToDb: boolean }> {
  if (!getSupabaseServerConfig()) {
    return { savedToDb: false };
  }

  try {
    const dbParkingId = CAMPUS_TO_DB_LOT_IDS[params.parkingId]?.[1] ?? params.parkingId;
    const feedback = params.answer === "fast" ? "quick" : "wait";
    const saved = await insertSupabaseRest("reports", {
      session_id: crypto.randomUUID(),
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

/** Ghi sự kiện quẹt thẻ ở cổng vào Supabase */
export async function insertSwipeEvent(params: {
  parkingId: string;
  gateId?: string;
  direction: "in" | "out";
  occurredAt?: string;
}): Promise<{ savedToDb: boolean }> {
  if (!getSupabaseServerConfig()) {
    return { savedToDb: false };
  }

  try {
    const dbParkingId = CAMPUS_TO_DB_LOT_IDS[params.parkingId]?.[1] ?? params.parkingId;
    const saved = await insertSupabaseRest("swipe_events", {
      gate_id: params.gateId ?? `${dbParkingId}-main`,
      direction: params.direction,
      occurred_at: params.occurredAt ?? new Date().toISOString(),
      source: "device",
    });
    return { savedToDb: saved };
  } catch {
    return { savedToDb: false };
  }
}
