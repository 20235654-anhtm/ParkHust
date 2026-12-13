// Chức năng 1, 2, 4, 5 – Tính toán chỗ trống, mức tắc cổng từ dữ liệu quẹt thẻ + báo cáo 1 chạm + dự đoán.

import { PARKHUST_CONFIG } from "@/lib/config";
import {
  HUST_BUILDINGS,
  HUST_PARKINGS,
  type SeedGateConfig,
  type SeedParkingConfig,
} from "@/lib/services/campus-data";
import { formatHHMM, predictParkingState } from "@/lib/services/forecast";
import { estimateWalkBetween } from "@/lib/services/routing";
import { getStore } from "@/lib/services/store";
import type { ParkingStatus } from "@/lib/status";
import type {
  Coordinates,
  GateDto,
  ParkingSummaryDto,
  ReportRecord,
  SwipeEventRecord,
} from "@/types/parking";

/** Ước lượng tốc độ quẹt tối đa (khoảng cách ngắn nhất) từ dữ liệu quẹt thẻ của cổng */
function estimateMinHeadwaySec(
  gate: SeedGateConfig,
  gateSwipes: SwipeEventRecord[],
): number {
  if (gateSwipes.length < 4) return gate.minHeadwaySec;
  const sorted = [...gateSwipes].sort((a, b) => a.timestamp - b.timestamp);
  const intervals: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const dtSec = (sorted[i].timestamp - sorted[i - 1].timestamp) / 1000;
    if (dtSec >= 3.5 && dtSec <= 60) {
      intervals.push(dtSec);
    }
  }
  if (intervals.length < 3) return gate.minHeadwaySec;
  intervals.sort((a, b) => a - b);
  // Phân vị 15% các khoảng cách ngắn nhất đại diện cho tốc độ quẹt tối đa thực tế
  const idx = Math.max(0, Math.floor(intervals.length * 0.15));
  return Math.max(4.5, Math.min(7.0, (intervals[idx] + gate.minHeadwaySec) / 2));
}

function evaluateSingleGate(params: {
  gate: SeedGateConfig;
  allGateSwipes: SwipeEventRecord[];
  nowMs: number;
  isLotFull: boolean;
  reportBias: "fast" | "slow" | null;
}): GateDto {
  const { gate, allGateSwipes, nowMs, isLotFull, reportBias } = params;
  const windowMs = PARKHUST_CONFIG.gate.recentWindowMinutes * 60_000;
  const recent = allGateSwipes
    .filter(
      (s) =>
        s.direction === "in" &&
        s.timestamp >= nowMs - windowMs &&
        s.timestamp <= nowMs,
    )
    .sort((a, b) => a.timestamp - b.timestamp);

  const latestTs =
    allGateSwipes.length > 0
      ? Math.max(...allGateSwipes.map((s) => s.timestamp))
      : nowMs;
  const updatedAt = formatHHMM(new Date(latestTs));

  if (isLotFull) {
    return {
      id: gate.id,
      name: gate.name,
      status: "full",
      label: "Đã đầy",
      perMinute: 0,
      avgHeadwaySec: null,
      updatedAt,
    };
  }

  const perMinute = Math.round(
    recent.length / PARKHUST_CONFIG.gate.recentWindowMinutes,
  );

  // Tính khoảng cách giữa các lượt quẹt liên tiếp trong cửa sổ gần nhất
  const intervals: number[] = [];
  for (let i = 1; i < recent.length; i++) {
    const dtSec = (recent[i].timestamp - recent[i - 1].timestamp) / 1000;
    if (dtSec >= 2 && dtSec <= 120) {
      intervals.push(dtSec);
    }
  }

  const minHeadwaySec = estimateMinHeadwaySec(gate, allGateSwipes);
  const avgHeadwaySec =
    intervals.length > 0
      ? Number(
          (intervals.reduce((sum, x) => sum + x, 0) / intervals.length).toFixed(1),
        )
      : null;

  let status: ParkingStatus = "available";
  if (
    avgHeadwaySec !== null &&
    intervals.length >= PARKHUST_CONFIG.gate.minIntervalsForJam
  ) {
    if (avgHeadwaySec <= minHeadwaySec * PARKHUST_CONFIG.gate.jamHeadwayMultiplier) {
      status = "jammed";
    } else if (
      avgHeadwaySec <=
      minHeadwaySec * PARKHUST_CONFIG.gate.busyHeadwayMultiplier
    ) {
      status = "busy-soon";
    }
  }

  // Kết hợp báo cáo 1 chạm của sinh viên trong 15 phút gần nhất
  if (reportBias === "slow") {
    status = status === "available" ? "busy-soon" : "jammed";
  } else if (reportBias === "fast" && status === "busy-soon") {
    status = "available";
  }

  const label =
    status === "jammed"
      ? "Đang tắc"
      : status === "busy-soon"
        ? "Hơi đông"
        : "Vào nhanh";

  return {
    id: gate.id,
    name: gate.name,
    status,
    label,
    perMinute,
    avgHeadwaySec,
    updatedAt,
  };
}

function resolveRecentReportBias(
  reports: ReportRecord[],
  nowMs: number,
): { bias: "fast" | "slow" | null; latestReportTs: number | null } {
  const validWindowMs = PARKHUST_CONFIG.report.validityMinutes * 60_000;
  const recent = reports.filter((r) => r.timestamp >= nowMs - validWindowMs);
  if (recent.length === 0) {
    return { bias: null, latestReportTs: null };
  }
  let fast = 0;
  let slow = 0;
  let latest = 0;
  for (const r of recent) {
    if (r.answer === "fast") fast++;
    else slow++;
    if (r.timestamp > latest) latest = r.timestamp;
  }
  return {
    bias: slow > fast ? "slow" : "fast",
    latestReportTs: latest,
  };
}

function computeSingleParkingSummary(params: {
  parking: SeedParkingConfig;
  now: Date;
  buildingCoord: Coordinates | null;
  userLocation: Coordinates | null;
}): ParkingSummaryDto {
  const { parking, now, buildingCoord, userLocation } = params;
  const nowMs = now.getTime();
  const db = getStore(nowMs);

  const parkingCoord: Coordinates = { lat: parking.lat, lng: parking.lng };
  const walkToBuilding = buildingCoord
    ? (() => {
        const w = estimateWalkBetween(parkingCoord, buildingCoord);
        return { minutes: w.minutes, meters: w.meters };
      })()
    : { minutes: 0, meters: 0 };

  const walkFromUser = userLocation
    ? (() => {
        const w = estimateWalkBetween(userLocation, parkingCoord);
        return { minutes: w.minutes, meters: w.meters };
      })()
    : null;

  const lotSwipes = db.swipes.filter((s) => s.parkingId === parking.id);
  const lotReports = db.reports.filter((r) => r.parkingId === parking.id);

  const latestSwipeTs =
    lotSwipes.length > 0 ? Math.max(...lotSwipes.map((s) => s.timestamp)) : null;
  const { bias: reportBias, latestReportTs } = resolveRecentReportBias(
    lotReports,
    nowMs,
  );

  const latestActivityTs = Math.max(latestSwipeTs ?? 0, latestReportTs ?? 0);
  const staleThresholdMs = PARKHUST_CONFIG.gate.staleToPredictionMinutes * 60_000;
  const isStale =
    latestActivityTs === 0 || nowMs - latestActivityTs > staleThresholdMs;

  // Khi chưa có dữ liệu quẹt thẻ mới và chưa có báo cáo mới -> Chức năng 5: Dự đoán
  if (isStale) {
    const predicted = predictParkingState(parking, now);
    return {
      id: parking.id,
      name: parking.name,
      lat: parking.lat,
      lng: parking.lng,
      status: predicted.status,
      free: predicted.free,
      total: predicted.total,
      isPrediction: true,
      updatedAt: predicted.updatedAt,
      updatedLabel: predicted.updatedLabel,
      gateSummary: predicted.gateSummary,
      gates: predicted.gates,
      price: parking.price,
      hours: parking.hours,
      vehicles: parking.vehicles,
      walkToBuilding,
      walkFromUser,
    };
  }

  // Công thức cốt lõi 1: Tổng chỗ & Chỗ trống từ diện tích và lượt vào - lượt ra
  const total = Math.floor(parking.areaSqm / parking.bikeAreaSqm);
  const baseParked = db.baselines[parking.id]?.baseParked ?? 0;
  let entries = 0;
  let exits = 0;
  for (const s of lotSwipes) {
    if (s.direction === "in") entries++;
    else exits++;
  }
  const parkedCount = Math.max(0, Math.min(total, baseParked + entries - exits));
  const free = Math.max(
    0,
    Math.floor(
      (parking.areaSqm - parkedCount * parking.bikeAreaSqm) / parking.bikeAreaSqm,
    ),
  );
  const freeRatio = total > 0 ? free / total : 0;
  const isLotFull = free === 0 || freeRatio <= PARKHUST_CONFIG.capacity.fullFreeRatio;

  // Công thức cốt lõi 2: Mức tắc ở từng cổng
  const gates: GateDto[] = parking.gates.map((gate, index) =>
    evaluateSingleGate({
      gate,
      allGateSwipes: lotSwipes.filter((s) => s.gateId === gate.id),
      nowMs,
      isLotFull,
      // Áp dụng phản hồi sinh viên chủ yếu lên cổng chính
      reportBias: index === 0 ? reportBias : null,
    }),
  );

  let status: ParkingStatus = "available";
  if (isLotFull) {
    status = "full";
  } else if (gates.some((g) => g.status === "jammed")) {
    // Nếu có cổng phụ còn vào nhanh, vẫn cảnh báo Sắp tắc/Đang tắc ở cổng chính
    status = gates.every((g) => g.status === "jammed") ? "jammed" : "busy-soon";
  } else if (
    gates.some((g) => g.status === "busy-soon") ||
    freeRatio <= PARKHUST_CONFIG.capacity.lowFreeRatio
  ) {
    status = "busy-soon";
  }

  let gateSummary = "vào nhanh";
  if (status === "full") {
    gateSummary = "không nhận thêm xe";
  } else if (gates.some((g) => g.status === "jammed")) {
    const freeAlt = gates.find((g) => g.status === "available");
    gateSummary = freeAlt ? `cổng chính tắc, ${freeAlt.name.toLowerCase()} nhanh` : "đang tắc";
  } else if (gates.some((g) => g.status === "busy-soon")) {
    const freeAlt = gates.find((g) => g.status === "available");
    gateSummary = freeAlt ? `hơi đông (${freeAlt.name.toLowerCase()} nhanh)` : "hơi đông";
  } else if (freeRatio <= PARKHUST_CONFIG.capacity.lowFreeRatio) {
    gateSummary = "vào nhanh, sắp hết chỗ";
  }

  const updatedAt = formatHHMM(new Date(latestActivityTs));

  return {
    id: parking.id,
    name: parking.name,
    lat: parking.lat,
    lng: parking.lng,
    status,
    free,
    total,
    isPrediction: false,
    updatedAt,
    updatedLabel: `Cập nhật ${updatedAt}`,
    gateSummary,
    gates,
    price: parking.price,
    hours: parking.hours,
    vehicles: parking.vehicles,
    walkToBuilding,
    walkFromUser,
  };
}

export function getAllParkingSummaries(options?: {
  buildingId?: string | null;
  userLocation?: Coordinates | null;
  now?: Date;
}): {
  parkings: ParkingSummaryDto[];
  lastUpdated: string;
} {
  const now = options?.now ?? new Date();
  const building = options?.buildingId
    ? HUST_BUILDINGS.find((b) => b.id === options.buildingId) ?? null
    : null;
  const buildingCoord = building ? { lat: building.lat, lng: building.lng } : null;
  const userLocation = options?.userLocation ?? null;

  const parkings = HUST_PARKINGS.map((p) =>
    computeSingleParkingSummary({
      parking: p,
      now,
      buildingCoord,
      userLocation,
    }),
  );

  return {
    parkings,
    lastUpdated: formatHHMM(now),
  };
}

export function getParkingById(
  id: string,
  options?: {
    buildingId?: string | null;
    userLocation?: Coordinates | null;
    now?: Date;
  },
): ParkingSummaryDto | null {
  const { parkings } = getAllParkingSummaries(options);
  return parkings.find((p) => p.id === id) ?? null;
}
