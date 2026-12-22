// Chức năng 3 – Tầng đọc dữ liệu Supabase (buildings, parking_lots, current_parking_status, parking_forecasts, walking_routes)
// và ghép với contract khuôn viên HUST để tính đề xuất nhà xe.

import { estimateCapacity, PARKING_LOTS } from "@/lib/contracts/campus";
import { RUSH_HOUR_PRESETS } from "@/lib/demo-state";
import { parkingLots as fallbackMockLots } from "@/lib/mock-data";
import { getVietnamDateTime, resolveStatusTarget } from "@/lib/services/class-time";
import { getDemoServerState } from "@/lib/services/demo-mode";
import {
  DEFAULT_SAVED_BUILDING_IDS,
  HUST_BUILDINGS,
  getRecommendationsForBuilding,
  type ParkingCandidateInput,
} from "@/lib/services/recommendation";
import { getGateSummary, getReportNote, type ParkingStatus } from "@/lib/status";
import {
  getSupabaseServerConfig,
  querySupabaseRest,
} from "@/lib/supabase/server";
import type {
  BuildingDto,
  RecommendationsResponseDto,
} from "@/types/recommendation";

type DbBuildingRow = {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
};

type DbParkingLotRow = {
  id: string;
  name: string;
  capacity: number | null;
  area_m2: number | null;
  vehicle_area_m2: number | null;
  latitude: number | null;
  longitude: number | null;
  is_demo: boolean;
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
  time_slot: string;
  avg_occupancy_rate: number;
  predicted_available: number | null;
  predicted_gate_status: Exclude<ParkingStatus, "full">;
  sample_days: number;
};

type DbWalkingRouteRow = {
  parking_id: string;
  building_id: string;
  distance_m: number;
  duration_seconds: number;
};

/** Ánh xạ mã nhà xe trên bản đồ (contracts/campus.ts) sang các mã tương ứng trong bảng parking_lots của Supabase */
export const CAMPUS_TO_DB_LOT_IDS: Record<string, string[]> = {
  c5: ["c5", "hust-c5"],
  c7: ["c7", "hust-c7"],
  b1: ["b1", "hust-b1"],
  b6: ["b6", "hust-b6"],
  b13: ["b13", "hust-b13"],
  "d3-d5": ["d3-d5", "hust-d3", "hust-d5"],
  "d4-6-8": ["d4-6-8", "hust-d8", "hust-d6", "hust-d4"],
  "d7-d9": ["d7-d9", "hust-d9", "hust-d7"],
};

function applyFeedbackToStatus(
  baseStatus: ParkingStatus,
  feedback: "quick" | "wait" | null,
): ParkingStatus {
  if (baseStatus === "full" || !feedback) return baseStatus;
  if (feedback === "wait") {
    return baseStatus === "available" ? "busy-soon" : "jammed";
  }
  if (feedback === "quick" && baseStatus === "busy-soon") {
    return "available";
  }
  return baseStatus;
}

function mergeBuildingsWithContract(
  dbRows: DbBuildingRow[] | null,
): BuildingDto[] {
  if (!dbRows || dbRows.length === 0) return HUST_BUILDINGS;

  const contractMap = new Map(HUST_BUILDINGS.map((b) => [b.id, b]));
  const merged = HUST_BUILDINGS.map((contractItem) => {
    const dbMatch = dbRows.find((r) => r.id === contractItem.id);
    if (!dbMatch) return contractItem;
    return {
      ...contractItem,
      name: dbMatch.name || contractItem.name,
      lat: dbMatch.latitude ?? contractItem.lat,
      lng: dbMatch.longitude ?? contractItem.lng,
    };
  });

  // Bổ sung các tòa mới có đủ tọa độ GPS trong Supabase nhưng chưa có trong contract tĩnh
  for (const row of dbRows) {
    if (
      !contractMap.has(row.id) &&
      row.latitude !== null &&
      row.longitude !== null
    ) {
      merged.push({
        id: row.id,
        name: row.name,
        lat: row.latitude,
        lng: row.longitude,
        saved: DEFAULT_SAVED_BUILDING_IDS.includes(row.id),
      });
    }
  }

  return merged;
}

/** Đọc danh sách tòa học từ Supabase (kết hợp tọa độ từ contracts/campus.ts khi cột GPS trên DB đang null) */
export async function fetchBuildingsFromSupabase(): Promise<{
  buildings: BuildingDto[];
  dataSource: "supabase" | "local";
}> {
  if (!getSupabaseServerConfig()) {
    return { buildings: HUST_BUILDINGS, dataSource: "local" };
  }

  try {
    const rows = await querySupabaseRest<DbBuildingRow>(
      "buildings",
      "id,name,latitude,longitude",
    );
    return {
      buildings: mergeBuildingsWithContract(rows),
      dataSource: rows ? "supabase" : "local",
    };
  } catch {
    return { buildings: HUST_BUILDINGS, dataSource: "local" };
  }
}

/** Đọc trạng thái nhà xe, dự đoán theo giờ vào lớp và tuyến đi bộ từ Supabase để xếp hạng đề xuất */
export async function fetchRecommendationsFromSupabase(params: {
  buildingId: string;
  /** null: dùng số liệu hiện tại */
  classTime: string | null;
  /** Ngày học YYYY-MM-DD */
  classDate: string;
  mode?: "default" | "rush-hour";
  now?: Date;
}): Promise<RecommendationsResponseDto | null> {
  const now = params.now ?? new Date();
  const mode = params.mode ?? "default";
  const demoServer = getDemoServerState();
  const {
    useCurrent,
    isoDow,
    halfHourSlot: targetSlot,
  } = resolveStatusTarget(params.classDate, params.classTime, now);
  const forcePrediction = params.classDate > getVietnamDateTime(now).date;

  if (!getSupabaseServerConfig()) {
    const parkings =
      mode === "rush-hour"
        ? PARKING_LOTS.map((campusLot) => {
            const total = estimateCapacity(campusLot.areaM2);
            const preset = RUSH_HOUR_PRESETS[campusLot.id];
            const free = Math.min(total, Math.max(0, preset.free));
            const status: ParkingStatus = free <= 0 ? "full" : preset.status;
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
              reportNote: preset.queueReports.length > 0 ? "Vừa có người báo" : "",
              gates: [
                {
                  name: "Cổng chính",
                  status,
                  perMinute: preset.perMinute,
                },
              ],
            };
          })
        : undefined;

    return getRecommendationsForBuilding({
      buildingId: params.buildingId,
      classTime: params.classTime,
      classDate: params.classDate,
      forcePrediction,
      parkings,
      dataSource: "local",
    });
  }

  try {
    const [dbBuildings, dbLots, dbStatuses, dbForecasts, dbWalkRoutes] =
      await Promise.all([
        querySupabaseRest<DbBuildingRow>(
          "buildings",
          "id,name,latitude,longitude",
        ),
        querySupabaseRest<DbParkingLotRow>(
          "parking_lots",
          "id,name,capacity,area_m2,vehicle_area_m2,latitude,longitude,is_demo",
        ),
        querySupabaseRest<DbCurrentStatusRow>(
          "current_parking_status",
          "parking_id,capacity,source,last_observed_at,last_report_at,recent_feedback,available_spaces,gate_status,vehicles_per_minute,is_prediction,status",
        ),
        querySupabaseRest<DbForecastRow>(
          "parking_forecasts",
          "parking_id,time_slot,avg_occupancy_rate,predicted_available,predicted_gate_status,sample_days",
          {
            day_of_week: `eq.${isoDow}`,
            time_slot: `eq.${targetSlot}`,
          },
        ),
        querySupabaseRest<DbWalkingRouteRow>(
          "walking_routes",
          "parking_id,building_id,distance_m,duration_seconds",
          {
            building_id: `eq.${params.buildingId}`,
          },
        ),
      ]);

    const buildings = mergeBuildingsWithContract(dbBuildings);
    if (!buildings.some((b) => b.id === params.buildingId)) {
      return null;
    }

    const lotById = new Map((dbLots ?? []).map((l) => [l.id, l]));
    const statusById = new Map((dbStatuses ?? []).map((s) => [s.parking_id, s]));
    const forecastById = new Map(
      (dbForecasts ?? []).map((f) => [f.parking_id, f]),
    );

    const walkingRoutes: Record<string, { minutes: number; meters: number }> = {};
    for (const r of dbWalkRoutes ?? []) {
      const estimate = {
        meters: r.distance_m,
        minutes: Math.max(1, Math.round(r.duration_seconds / 60)),
      };
      walkingRoutes[r.parking_id] = estimate;
      // Ánh xạ ngược về mã nhà xe trên bản đồ nếu bảng walking_routes lưu mã hust-*
      for (const [campusId, aliases] of Object.entries(CAMPUS_TO_DB_LOT_IDS)) {
        if (aliases.includes(r.parking_id)) {
          walkingRoutes[campusId] = estimate;
        }
      }
    }

    let resolvedFromDbCount = 0;
    let fallbackCount = 0;

    const candidates: ParkingCandidateInput[] = PARKING_LOTS.map((campusLot) => {
      const candidateDbIds = CAMPUS_TO_DB_LOT_IDS[campusLot.id] ?? [campusLot.id];
      const matchedDbId =
        candidateDbIds.find((id) => {
          const st = statusById.get(id);
          const fc = forecastById.get(id);
          return (
            (st && st.source !== "unknown" && st.available_spaces !== null) ||
            fc !== undefined
          );
        }) ?? candidateDbIds.find((id) => lotById.has(id));

      const dbLot = matchedDbId ? lotById.get(matchedDbId) : undefined;
      const dbStatus = matchedDbId ? statusById.get(matchedDbId) : undefined;
      const dbForecast = matchedDbId ? forecastById.get(matchedDbId) : undefined;

      const totalCapacity =
        dbLot?.capacity ??
        (dbLot?.area_m2
          ? Math.floor(dbLot.area_m2 / (dbLot.vehicle_area_m2 || 2.5))
          : estimateCapacity(campusLot.areaM2));

      const lat = campusLot.lat;
      const lng = campusLot.lng;
      const name = campusLot.name;

      const dbObservedMs = dbStatus?.last_observed_at
        ? Date.parse(dbStatus.last_observed_at)
        : 0;
      const freshAfterDemoReset =
        mode === "rush-hour"
          ? demoServer.rushHourStartedAt === null ||
            dbObservedMs >= demoServer.rushHourStartedAt
          : demoServer.defaultModeSince === null ||
            dbObservedMs >= demoServer.defaultModeSince;

      const hasFreshObservation =
        useCurrent &&
        dbStatus !== undefined &&
        (dbStatus.source === "device" || dbStatus.source === "simulator") &&
        dbStatus.available_spaces !== null &&
        freshAfterDemoReset;

      const rushSinceMs = demoServer.rushHourStartedAt ?? now.getTime();
      const dbReportMs = dbStatus?.last_report_at
        ? Date.parse(dbStatus.last_report_at)
        : 0;
      const recentFeedback = useCurrent
        ? mode === "rush-hour"
          ? dbReportMs >= rushSinceMs
            ? (dbStatus?.recent_feedback ?? null)
            : null
          : (dbStatus?.recent_feedback ?? null)
        : null;

      if (mode === "rush-hour" && !hasFreshObservation) {
        resolvedFromDbCount += 1;
        const preset = RUSH_HOUR_PRESETS[campusLot.id];
        const free = Math.min(totalCapacity, Math.max(0, preset.free));
        const rawStatus: ParkingStatus = free <= 0 ? "full" : preset.status;
        const status = applyFeedbackToStatus(rawStatus, recentFeedback);

        return {
          id: campusLot.id,
          name,
          lat,
          lng,
          status,
          free,
          total: totalCapacity,
          isPrediction: false,
          gateSummary: getGateSummary(status),
          reportNote:
            preset.queueReports.length > 0
              ? "Vừa có người báo"
              : getReportNote(status, recentFeedback),
          gates: [
            {
              name: "Cổng chính",
              status,
              perMinute: preset.perMinute,
            },
          ],
        };
      }

      if (hasFreshObservation && dbStatus) {
        resolvedFromDbCount += 1;
        const free = Math.max(0, dbStatus.available_spaces ?? 0);
        const rawStatus: ParkingStatus =
          free <= 0
            ? "full"
            : (dbStatus.status ?? dbStatus.gate_status ?? "available");
        const status = applyFeedbackToStatus(rawStatus, recentFeedback);
        const perMinute = Math.round(dbStatus.vehicles_per_minute ?? 0);

        return {
          id: campusLot.id,
          name,
          lat,
          lng,
          status,
          free,
          total: totalCapacity,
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
        };
      }

      if (dbForecast) {
        resolvedFromDbCount += 1;
        const free = Math.max(
          0,
          dbForecast.predicted_available ??
            Math.round(totalCapacity * (1 - dbForecast.avg_occupancy_rate)),
        );
        const rawStatus: ParkingStatus =
          free <= 0 ? "full" : dbForecast.predicted_gate_status;
        const status = applyFeedbackToStatus(rawStatus, recentFeedback);

        return {
          id: campusLot.id,
          name,
          lat,
          lng,
          status,
          free,
          total: totalCapacity,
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
        };
      }

      // Khi nhà xe thực tế trên DB chưa nạp lịch sử/sức chứa (source = 'unknown'),
      // giữ trạng thái mẫu từ mock-data của bãi đó (tuyệt đối không gán lịch sử của bãi mẫu a/b/c/d sang)
      fallbackCount += 1;
      const mockLot = fallbackMockLots.find((m) => m.id === campusLot.id);
      if (mockLot) {
        return {
          ...mockLot,
          name,
          lat,
          lng,
        };
      }

      return {
        id: campusLot.id,
        name,
        lat,
        lng,
        status: "available",
        free: Math.round(totalCapacity * 0.5),
        total: totalCapacity,
        isPrediction: true,
        gateSummary: getGateSummary("available"),
        reportNote: "",
        gates: [],
      };
    });

    const dataSource =
      fallbackCount === 0
        ? "supabase"
        : resolvedFromDbCount > 0 || (dbBuildings && dbBuildings.length > 0)
          ? "supabase+fallback"
          : "local";

    return getRecommendationsForBuilding({
      buildingId: params.buildingId,
      classTime: params.classTime,
      classDate: params.classDate,
      forcePrediction,
      buildings,
      parkings: candidates,
      walkingRoutes,
      dataSource,
    });
  } catch {
    // Nếu mạng hoặc Supabase tạm thời gián đoạn, tự động fallback để không sập giao diện
    return getRecommendationsForBuilding({
      buildingId: params.buildingId,
      classTime: params.classTime,
      classDate: params.classDate,
      forcePrediction,
      dataSource: "local",
    });
  }
}
