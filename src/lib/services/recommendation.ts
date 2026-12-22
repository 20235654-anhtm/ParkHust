// Chức năng 3 – Logic nghiệp vụ đề xuất nhà xe phù hợp theo tòa học đã lưu và giờ vào lớp.
// Xếp hạng dựa trên 3 yếu tố: (1) Thời gian đi bộ đến tòa đích, (2) Tình trạng chỗ trống, (3) Tình trạng cổng.

import { BUILDINGS } from "@/lib/contracts/campus";
import { parkingLots } from "@/lib/mock-data";
import {
  estimateCampusWalk,
  estimateWalkMinutesFromMeters,
  findWalkRoute,
} from "@/lib/services/directions";
import type { ParkingStatus } from "@/lib/status";
import type {
  BuildingDto,
  RecommendationItemDto,
  RecommendationsResponseDto,
} from "@/types/recommendation";

const RECOMMENDATION_THRESHOLDS = {
  /** Hệ số đường đi bộ thực tế quanh các tòa nhà so với đường chim bay */
  campusDetourFactor: 1.25,
  /** Thời gian đệm từ cổng tòa học lên phòng học trước giờ vào lớp (phút) */
  classBufferMinutes: 2,
  /** Thời gian chờ ước tính tại cổng theo từng trạng thái (phút) */
  gateWaitMinutes: {
    available: 1,
    "busy-soon": 3,
    jammed: 7,
    full: 99,
  } satisfies Record<ParkingStatus, number>,
  /** Trọng số phạt thời gian phải xếp hàng chờ ở cổng khi chấm điểm */
  gateWaitWeight: 1.35,
  /** Ngưỡng cảnh báo sắp hết chỗ (số chỗ tuyệt đối hoặc tỷ lệ trống) */
  criticalFreeSpots: 20,
  criticalFreeRatio: 0.08,
  lowFreeSpots: 50,
  lowFreeRatio: 0.15,
} as const;

/** Tòa được đánh dấu lưu sẵn trong lần mở đầu tiên */
export const DEFAULT_SAVED_BUILDING_IDS: string[] = ["d8", "c7"];

/** Danh sách tòa học HUST, tọa độ lấy từ contract chung */
export const HUST_BUILDINGS: BuildingDto[] = BUILDINGS.map((b) => ({
  ...b,
  saved: DEFAULT_SAVED_BUILDING_IDS.includes(b.id),
}));

export type ParkingCandidateInput = {
  id: string;
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  isPrediction: boolean;
  gateSummary: string;
  /** "Vừa có người báo" hoặc chuỗi rỗng */
  reportNote: string;
  gates: {
    name: string;
    status: ParkingStatus;
    perMinute: number;
  }[];
  lat: number;
  lng: number;
};

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Quãng đường (m) và thời gian đi bộ (phút) từ nhà xe tới tòa, cùng tuyến với màn chỉ đường */
export function estimateWalkToBuilding(
  parking: Pick<ParkingCandidateInput, "id" | "lat" | "lng">,
  building: Pick<BuildingDto, "id" | "lat" | "lng">,
): { minutes: number; meters: number } {
  const route = findWalkRoute(parking.id, building.id);
  if (route) {
    return estimateCampusWalk(parking.id, building.id, route.meters);
  }

  // Tòa nằm ngoài khu vực có dữ liệu đường: ước lượng theo đường chim bay
  const straightMeters = haversineMeters(parking, building);
  const walkMeters = Math.max(
    40,
    Math.round((straightMeters * RECOMMENDATION_THRESHOLDS.campusDetourFactor) / 5) * 5,
  );
  return {
    minutes: estimateWalkMinutesFromMeters(walkMeters),
    meters: walkMeters,
  };
}

/** Ước lượng thời gian chờ ở cổng: xét cả trạng thái chung lẫn cổng thông thoáng nhất của nhà xe */
function estimateGateWaitMinutes(parking: ParkingCandidateInput): number {
  const overallWait = RECOMMENDATION_THRESHOLDS.gateWaitMinutes[parking.status];
  if (parking.gates.length === 0) return overallWait;

  const bestGateWait = Math.min(
    ...parking.gates.map(
      (g) => RECOMMENDATION_THRESHOLDS.gateWaitMinutes[g.status],
    ),
  );
  // Nếu nhà xe có cổng phụ thông thoáng hơn cổng chính, thời gian chờ thực tế giảm đáng kể
  return Math.round(((overallWait + bestGateWait) / 2) * 10) / 10;
}

/** Giờ muộn nhất phải có mặt ở nhà xe để kịp giờ vào lớp: trừ thời gian đi bộ, chờ ở cổng và lên phòng học */
export function getArriveBefore(
  parking: ParkingCandidateInput,
  walkMinutes: number,
  classTime: string | null,
): string | null {
  if (!classTime) return null;
  return subtractMinutesFromHHMM(
    classTime,
    walkMinutes +
      estimateGateWaitMinutes(parking) +
      RECOMMENDATION_THRESHOLDS.classBufferMinutes,
  );
}

/** Điểm phạt rủi ro chỗ trống thấp (tránh đề xuất nhà xe sắp đầy khi nhà xe khác chỉ xa hơn ít phút) */
function computeCapacityPenalty(free: number, total: number): number {
  if (total <= 0 || free <= 0) return 999;
  const freeRatio = free / total;
  if (
    free <= RECOMMENDATION_THRESHOLDS.criticalFreeSpots ||
    freeRatio <= RECOMMENDATION_THRESHOLDS.criticalFreeRatio
  ) {
    return 4.5;
  }
  if (
    free <= RECOMMENDATION_THRESHOLDS.lowFreeSpots ||
    freeRatio <= RECOMMENDATION_THRESHOLDS.lowFreeRatio
  ) {
    return 2.0;
  }
  return 0;
}

/** Đưa nhà xe còn kịp giờ lên trước nhà xe đã sát giờ rồi đánh lại thứ hạng; trong mỗi nhóm giữ thứ tự phù hợp, hết chỗ vẫn nằm cuối */
export function putReachableFirst<T extends { rank: number | null; isLate: boolean }>(
  items: T[],
): T[] {
  const available = items.filter((item) => item.rank !== null);
  return [
    ...[
      ...available.filter((item) => !item.isLate),
      ...available.filter((item) => item.isLate),
    ].map((item, index) => ({ ...item, rank: index + 1 })),
    ...items.filter((item) => item.rank === null),
  ];
}

/** Trừ lùi số phút từ mốc giờ vào lớp HH:MM để ra giờ "Có mặt trước HH:MM" */
export function subtractMinutesFromHHMM(
  hhmm: string,
  minusMinutes: number,
): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = (((h * 60 + m - Math.ceil(minusMinutes)) % 1440) + 1440) % 1440;
  const outH = String(Math.floor(total / 60)).padStart(2, "0");
  const outM = String(total % 60).padStart(2, "0");
  return `${outH}:${outM}`;
}

export function getBuildingsList(): BuildingDto[] {
  return HUST_BUILDINGS;
}

function getCurrentParkingCandidates(): ParkingCandidateInput[] {
  return parkingLots;
}

/**
 * Nhóm ưu tiên xếp hạng:
 * 1. Thoáng < 5 phút
 * 2. Đông < 5 phút
 * 3. Thoáng / Đông ≥ 5 phút (xếp theo thời gian đi bộ)
 * 4. Tắc (xếp theo thời gian đi bộ)
 */
function getRecommendationTier(
  status: ParkingStatus,
  walkMinutes: number,
): number {
  if (status === "jammed") return 4;
  if (walkMinutes < 5) {
    return status === "available" ? 1 : 2;
  }
  return 3;
}

/** Danh sách mọi nhà xe xếp theo độ phù hợp: Thoáng <5p → Đông <5p → Thoáng/Đông ≥5p theo thời gian → Tắc theo thời gian → Hết chỗ */
export function getRecommendationsForBuilding(params: {
  buildingId: string;
  /** null: chỉ tìm nhà xe phù hợp lúc này, không tính giờ phải có mặt */
  classTime: string | null;
  /** Ngày học YYYY-MM-DD */
  classDate: string;
  /** Lớp chưa tới: mọi số liệu đều phải ghi là dự đoán */
  forcePrediction?: boolean;
  buildings?: BuildingDto[];
  parkings?: ParkingCandidateInput[];
  /** Thời gian đi bộ đã khảo sát từ bảng walking_routes của Supabase (nếu có) */
  walkingRoutes?: Record<string, { minutes: number; meters: number }>;
  dataSource?: "supabase" | "supabase+fallback" | "local";
}): RecommendationsResponseDto | null {
  const buildings = params.buildings ?? getBuildingsList();
  const building = buildings.find((b) => b.id === params.buildingId);
  if (!building) return null;

  const candidatesSource = params.parkings ?? getCurrentParkingCandidates();

  const isFull = (p: ParkingCandidateInput) => p.status === "full" || p.free <= 0;
  const getWalk = (p: ParkingCandidateInput) =>
    params.walkingRoutes?.[p.id] ?? estimateWalkToBuilding(p, building);

  const scored = candidatesSource
    .filter((p) => !isFull(p))
    .map((p) => {
      const walk = getWalk(p);
      const gateWait = estimateGateWaitMinutes(p);
      const tier = getRecommendationTier(p.status, walk.minutes);
      const capacityPenalty = computeCapacityPenalty(p.free, p.total);
      const predictionPenalty = p.isPrediction ? 1.0 : 0;

      // Điểm chi phí tham khảo (cùng tier vẫn ưu tiên đi bộ nhanh và ít chờ)
      const score = Number(
        (
          walk.minutes +
          gateWait * RECOMMENDATION_THRESHOLDS.gateWaitWeight +
          capacityPenalty +
          predictionPenalty
        ).toFixed(2),
      );

      const arriveBefore = getArriveBefore(p, walk.minutes, params.classTime);

      return {
        parking: p,
        walk,
        tier,
        gateWait,
        arriveBefore,
        score,
      };
    })
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.walk.minutes !== b.walk.minutes) {
        return a.walk.minutes - b.walk.minutes;
      }
      if (a.parking.status !== b.parking.status) {
        return a.parking.status === "available" ? -1 : 1;
      }
      return b.parking.free - a.parking.free;
    });

  const rankedItems: RecommendationItemDto[] = scored.map((entry, index) => ({
    parkingId: entry.parking.id,
    rank: index + 1,
    name: entry.parking.name,
    status: entry.parking.status,
    isPrediction: params.forcePrediction || entry.parking.isPrediction,
    walkMinutes: entry.walk.minutes,
    walkMeters: entry.walk.meters,
    free: entry.parking.free,
    total: entry.parking.total,
    gateSummary: entry.parking.gateSummary,
    reportNote: entry.parking.reportNote,
    estimatedGateWaitMinutes: Math.ceil(entry.gateWait),
    arriveBefore: entry.arriveBefore,
    score: entry.score,
  }));

  const fullItems: RecommendationItemDto[] = candidatesSource
    .filter(isFull)
    .map((p) => ({ parking: p, walk: getWalk(p) }))
    .sort((a, b) => a.walk.minutes - b.walk.minutes)
    .map(({ parking, walk }) => ({
      parkingId: parking.id,
      rank: null,
      name: parking.name,
      status: "full",
      isPrediction: params.forcePrediction || parking.isPrediction,
      walkMinutes: walk.minutes,
      walkMeters: walk.meters,
      free: 0,
      total: parking.total,
      gateSummary: "",
      reportNote: "",
      estimatedGateWaitMinutes: null,
      arriveBefore: null,
      score: null,
    }));

  return {
    buildingId: building.id,
    buildingName: building.name,
    classTime: params.classTime,
    classDate: params.classDate,
    items: [...rankedItems, ...fullItems],
    dataSource: params.dataSource ?? "local",
  };
}
