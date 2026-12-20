// Chức năng 1, 2, 4, 5 – Tính toán chỗ trống, mức tắc cổng cho 7 nhà xe HUST
// và phủ dữ liệu thật từ Supabase (nếu đã cấu hình .env.local).

import { PARKHUST_CONFIG } from "@/lib/config";
import { BUILDINGS } from "@/lib/contracts/campus";
import {
  CAMPUS_PARKING_CONFIGS,
  type GateConfig,
  type ParkingRuntimeConfig,
} from "@/lib/services/campus-gates";
import { estimateWalkBetween } from "@/lib/services/routing";
import { getStore } from "@/lib/services/store";
import {
  fetchSupabaseParkingOverlays,
  type SupabaseParkingOverlay,
} from "@/lib/services/supabase-parking";
import type { ParkingStatus } from "@/lib/status";
import type {
  Coordinates,
  GateDto,
  ParkingSummaryDto,
  ReportRecord,
  SwipeEventRecord,
} from "@/types/parking";

const VN_WEEKDAYS = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
] as const;

export function formatHHMM(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

export function getVietnamWeekdayLabel(date: Date): string {
  const weekdayStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
  }).format(date);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return VN_WEEKDAYS[map[weekdayStr] ?? date.getDay()];
}

function gateLabelForStatus(status: ParkingStatus): string {
  return status === "full"
    ? "Đã đầy"
    : status === "jammed"
      ? "Đang tắc"
      : status === "busy-soon"
        ? "Hơi đông"
        : "Vào nhanh";
}

function summarizeGates(
  status: ParkingStatus,
  gates: GateDto[],
  freeRatio: number,
): string {
  if (status === "full") return "không nhận thêm xe";
  if (gates.some((g) => g.status === "jammed")) {
    const freeAlt = gates.find((g) => g.status === "available");
    return freeAlt
      ? `cổng chính tắc, ${freeAlt.name.toLowerCase()} nhanh`
      : "đang tắc";
  }
  if (gates.some((g) => g.status === "busy-soon")) {
    const freeAlt = gates.find((g) => g.status === "available");
    return freeAlt
      ? `hơi đông (${freeAlt.name.toLowerCase()} nhanh)`
      : "hơi đông";
  }
  if (freeRatio <= PARKHUST_CONFIG.capacity.lowFreeRatio) {
    return "vào nhanh, sắp hết chỗ";
  }
  return "vào nhanh";
}

function estimateMinHeadwaySec(
  gate: GateConfig,
  gateSwipes: SwipeEventRecord[],
): number {
  if (gateSwipes.length < 4) return gate.minHeadwaySec;
  const sorted = [...gateSwipes].sort((a, b) => a.timestamp - b.timestamp);
  const intervals: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const dtSec = (sorted[i].timestamp - sorted[i - 1].timestamp) / 1000;
    if (dtSec >= 3.5 && dtSec <= 60) intervals.push(dtSec);
  }
  if (intervals.length < 3) return gate.minHeadwaySec;
  intervals.sort((a, b) => a - b);
  const idx = Math.max(0, Math.floor(intervals.length * 0.15));
  return Math.max(4.5, Math.min(7.0, (intervals[idx] + gate.minHeadwaySec) / 2));
}

function evaluateSingleGate(params: {
  gate: GateConfig;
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
  const intervals: number[] = [];
  for (let i = 1; i < recent.length; i++) {
    const dtSec = (recent[i].timestamp - recent[i - 1].timestamp) / 1000;
    if (dtSec >= 2 && dtSec <= 120) intervals.push(dtSec);
  }

  const minHeadwaySec = estimateMinHeadwaySec(gate, allGateSwipes);
  const avgHeadwaySec =
    intervals.length > 0
      ? Number(
          (intervals.reduce((s, x) => s + x, 0) / intervals.length).toFixed(1),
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

  if (reportBias === "slow") {
    status = status === "available" ? "busy-soon" : "jammed";
  } else if (reportBias === "fast" && status === "busy-soon") {
    status = "available";
  }

  return {
    id: gate.id,
    name: gate.name,
    status,
    label: gateLabelForStatus(status),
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
  if (recent.length === 0) return { bias: null, latestReportTs: null };

  let fast = 0;
  let slow = 0;
  let latest = 0;
  for (const r of recent) {
    if (r.answer === "fast") fast++;
    else slow++;
    if (r.timestamp > latest) latest = r.timestamp;
  }
  return { bias: slow > fast ? "slow" : "fast", latestReportTs: latest };
}

function buildPredictionFallback(
  parking: ParkingRuntimeConfig,
  now: Date,
  walk: { minutes: number; meters: number },
  walkFromUser: { minutes: number; meters: number } | null,
): ParkingSummaryDto {
  const updatedAt = formatHHMM(now);
  const weekday = getVietnamWeekdayLabel(now);
  const occupancy = Math.min(0.88, Math.max(0.25, parking.peakBias));
  const free = Math.max(0, Math.round(parking.capacity * (1 - occupancy)));
  const status: ParkingStatus =
    free <= 0 ? "full" : occupancy >= 0.85 ? "busy-soon" : "available";

  const gates: GateDto[] = parking.gates.map((g) => ({
    id: g.id,
    name: g.name,
    status,
    label: gateLabelForStatus(status),
    perMinute: status === "available" ? 4 : 7,
    avgHeadwaySec: null,
    updatedAt,
  }));

  return {
    id: parking.id,
    name: parking.name,
    lat: parking.lat,
    lng: parking.lng,
    areaM2: parking.areaM2,
    status,
    free,
    total: parking.capacity,
    isPrediction: true,
    updatedAt,
    updatedLabel: `Dự đoán theo ${weekday}, ${updatedAt}`,
    gateSummary: summarizeGates(status, gates, free / parking.capacity),
    gates,
    price: parking.price,
    hours: parking.hours,
    vehicles: parking.vehicles,
    walk,
    walkFromUser,
  };
}

function computeSingleParkingSummary(params: {
  parking: ParkingRuntimeConfig;
  now: Date;
  buildingCoord: Coordinates | null;
  userLocation: Coordinates | null;
}): ParkingSummaryDto {
  const { parking, now, buildingCoord, userLocation } = params;
  const nowMs = now.getTime();
  const db = getStore(nowMs);

  const parkingCoord: Coordinates = { lat: parking.lat, lng: parking.lng };
  const walk = buildingCoord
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
  const staleMs = PARKHUST_CONFIG.gate.staleToPredictionMinutes * 60_000;

  if (latestActivityTs === 0 || nowMs - latestActivityTs > staleMs) {
    return buildPredictionFallback(parking, now, walk, walkFromUser);
  }

  const total = parking.capacity;
  const baseParked = db.baselines[parking.id]?.baseParked ?? 0;
  let entries = 0;
  let exits = 0;
  for (const s of lotSwipes) {
    if (s.direction === "in") entries++;
    else exits++;
  }
  const parked = Math.max(0, Math.min(total, baseParked + entries - exits));
  const free = Math.max(0, total - parked);
  const freeRatio = total > 0 ? free / total : 0;
  const isLotFull =
    free === 0 || freeRatio <= PARKHUST_CONFIG.capacity.fullFreeRatio;

  const gates: GateDto[] = parking.gates.map((gate, idx) =>
    evaluateSingleGate({
      gate,
      allGateSwipes: lotSwipes.filter((s) => s.gateId === gate.id),
      nowMs,
      isLotFull,
      reportBias: idx === 0 ? reportBias : null,
    }),
  );

  let status: ParkingStatus = "available";
  if (isLotFull) {
    status = "full";
  } else if (gates.some((g) => g.status === "jammed")) {
    status = gates.every((g) => g.status === "jammed") ? "jammed" : "busy-soon";
  } else if (
    gates.some((g) => g.status === "busy-soon") ||
    freeRatio <= PARKHUST_CONFIG.capacity.lowFreeRatio
  ) {
    status = "busy-soon";
  }

  const updatedAt = formatHHMM(new Date(latestActivityTs));

  return {
    id: parking.id,
    name: parking.name,
    lat: parking.lat,
    lng: parking.lng,
    areaM2: parking.areaM2,
    status,
    free,
    total,
    isPrediction: false,
    updatedAt,
    updatedLabel: `Cập nhật ${updatedAt}`,
    gateSummary: summarizeGates(status, gates, freeRatio),
    gates,
    price: parking.price,
    hours: parking.hours,
    vehicles: parking.vehicles,
    walk,
    walkFromUser,
  };
}

function applySupabaseOverlay(
  summary: ParkingSummaryDto,
  overlay: SupabaseParkingOverlay,
): ParkingSummaryDto {
  if (overlay.source === "unknown" || overlay.availableSpaces === null) {
    return summary;
  }

  const total = overlay.capacity > 0 ? overlay.capacity : summary.total;
  const free = Math.max(0, Math.min(total, overlay.availableSpaces));
  const freeRatio = total > 0 ? free / total : 0;
  const status: ParkingStatus =
    overlay.status ?? (free <= 0 ? "full" : "available");

  const updatedGates: GateDto[] = summary.gates.map((gate) => {
    const matched = overlay.gates.find((g) => g.gateId === gate.id);
    if (!matched) {
      return status === "full"
        ? { ...gate, status: "full", label: "Đã đầy", perMinute: 0 }
        : gate;
    }
    const gStatus: ParkingStatus = status === "full" ? "full" : matched.gateStatus;
    return {
      ...gate,
      status: gStatus,
      label: gateLabelForStatus(gStatus),
      perMinute: Math.round(matched.vehiclesPerMinute),
      updatedAt: formatHHMM(new Date(matched.recordedAt)),
    };
  });

  const updatedAt = overlay.lastObservedAt
    ? formatHHMM(new Date(overlay.lastObservedAt))
    : summary.updatedAt;
  const updatedLabel = overlay.isPrediction
    ? summary.updatedLabel.startsWith("Dự đoán")
      ? summary.updatedLabel
      : "Dự đoán theo lịch sử"
    : `Cập nhật ${updatedAt}`;

  return {
    ...summary,
    status,
    free,
    total,
    isPrediction: overlay.isPrediction,
    updatedAt,
    updatedLabel,
    gateSummary: summarizeGates(status, updatedGates, freeRatio),
    gates: updatedGates,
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
    ? BUILDINGS.find((b) => b.id === options.buildingId) ?? null
    : null;
  const buildingCoord = building ? { lat: building.lat, lng: building.lng } : null;
  const userLocation = options?.userLocation ?? null;

  const parkings = CAMPUS_PARKING_CONFIGS.map((p) =>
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

export async function getAllParkingSummariesAsync(options?: {
  buildingId?: string | null;
  userLocation?: Coordinates | null;
  now?: Date;
}): Promise<{
  parkings: ParkingSummaryDto[];
  lastUpdated: string;
  source: "supabase" | "memory";
}> {
  const now = options?.now ?? new Date();
  const base = getAllParkingSummaries({ ...options, now });
  const overlays = await fetchSupabaseParkingOverlays(now);
  if (!overlays || overlays.size === 0) {
    return { ...base, source: "memory" };
  }

  let usedSupabase = false;
  const parkings = base.parkings.map((p) => {
    const overlay = overlays.get(p.id);
    if (!overlay || overlay.source === "unknown") return p;
    usedSupabase = true;
    return applySupabaseOverlay(p, overlay);
  });

  return {
    parkings,
    lastUpdated: base.lastUpdated,
    source: usedSupabase ? "supabase" : "memory",
  };
}

export async function getParkingByIdAsync(
  id: string,
  options?: {
    buildingId?: string | null;
    userLocation?: Coordinates | null;
    now?: Date;
  },
): Promise<ParkingSummaryDto | null> {
  const { parkings } = await getAllParkingSummariesAsync(options);
  return parkings.find((p) => p.id === id) ?? null;
}
