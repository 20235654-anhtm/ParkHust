// Chức năng 3 – Logic nghiệp vụ đề xuất nhà xe phù hợp theo tòa học đã lưu và giờ vào lớp.
// Xếp hạng dựa trên 3 yếu tố: (1) Thời gian đi bộ đến tòa đích, (2) Tình trạng chỗ trống, (3) Tình trạng cổng.

import { parkingLots } from "@/lib/mock-data";
import type { ParkingStatus } from "@/lib/status";
import type {
  BuildingDto,
  RecommendationItemDto,
  RecommendationsResponseDto,
} from "@/types/recommendation";

export const ALL_CLASS_TIMES = [
  "06:45",
  "09:20",
  "12:30",
  "15:05",
  "17:30",
] as const;

const RECOMMENDATION_THRESHOLDS = {
  /** Tốc độ đi bộ trung bình của sinh viên trong khuôn viên: ~4.8 km/h = 80 m/phút */
  walkMetersPerMinute: 80,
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

/** Danh sách tòa học HUST (có cả tọa độ GPS thực tế lẫn tọa độ % cho bản đồ khung hiện tại) */
export const HUST_BUILDINGS: BuildingDto[] = [
  {
    id: "d8",
    name: "D8",
    subtitle: "Giảng đường D8",
    lat: 21.00375,
    lng: 105.84495,
    top: 66,
    left: 62,
    saved: true,
  },
  {
    id: "c7",
    name: "C7",
    subtitle: "Tòa C7",
    lat: 21.00525,
    lng: 105.84235,
    top: 30,
    left: 28,
    saved: true,
  },
  {
    id: "c1",
    name: "C1",
    subtitle: "Tòa hành chính C1",
    lat: 21.00585,
    lng: 105.84335,
    top: 18,
    left: 42,
    saved: false,
  },
  {
    id: "c2",
    name: "C2",
    subtitle: "Hội trường C2",
    lat: 21.00625,
    lng: 105.84365,
    top: 12,
    left: 47,
    saved: false,
  },
  {
    id: "c9",
    name: "C9",
    subtitle: "Giảng đường C9",
    lat: 21.00465,
    lng: 105.84215,
    top: 44,
    left: 24,
    saved: false,
  },
  {
    id: "d3",
    name: "D3",
    subtitle: "Giảng đường D3 – D3-5",
    lat: 21.00445,
    lng: 105.84565,
    top: 48,
    left: 72,
    saved: false,
  },
  {
    id: "d5",
    name: "D5",
    subtitle: "Giảng đường D5",
    lat: 21.00415,
    lng: 105.84635,
    top: 55,
    left: 80,
    saved: false,
  },
  {
    id: "d6",
    name: "D6",
    subtitle: "Giảng đường D6",
    lat: 21.00365,
    lng: 105.84345,
    top: 68,
    left: 43,
    saved: false,
  },
  {
    id: "d9",
    name: "D9",
    subtitle: "Giảng đường D9",
    lat: 21.00335,
    lng: 105.84435,
    top: 75,
    left: 54,
    saved: false,
  },
  {
    id: "b1",
    name: "B1",
    subtitle: "Trường CNTT & Truyền thông",
    lat: 21.00435,
    lng: 105.84695,
    top: 50,
    left: 88,
    saved: false,
  },
  {
    id: "tc",
    name: "TC",
    subtitle: "Nhà thi đấu Bách Khoa",
    lat: 21.00285,
    lng: 105.84655,
    top: 84,
    left: 83,
    saved: false,
  },
];

/** Tọa độ thực tế của các nhà xe hiện có trong khuôn viên HUST */
const PARKING_COORDINATES: Record<string, { lat: number; lng: number }> = {
  // Nhà xe A (gần khu D6 - D8)
  a: { lat: 21.00395, lng: 105.84535 },
  // Nhà xe B (khu trung tâm / D3 - D5)
  b: { lat: 21.00485, lng: 105.84485 },
  // Nhà xe C (khu C7 - Trần Đại Nghĩa)
  c: { lat: 21.00535, lng: 105.84255 },
  // Nhà xe D (khu cổng Giải Phóng / C9)
  d: { lat: 21.00445, lng: 105.84145 },
};

export type ParkingCandidateInput = {
  id: string;
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  isPrediction: boolean;
  top: number;
  left: number;
  gateSummary: string;
  gates: {
    name: string;
    status: ParkingStatus;
    label: string;
    perMinute: number;
  }[];
  lat?: number;
  lng?: number;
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

function resolveParkingCoords(parking: ParkingCandidateInput): {
  lat: number;
  lng: number;
} {
  if (parking.lat !== undefined && parking.lng !== undefined) {
    return { lat: parking.lat, lng: parking.lng };
  }
  const known = PARKING_COORDINATES[parking.id];
  if (known) return known;

  // Fallback quy đổi từ tọa độ % khung khuôn viên (~650m × 500m) nếu thêm nhà xe mới chưa có GPS
  return {
    lat: 21.0067 - (parking.top / 100) * 0.0045,
    lng: 105.841 + (parking.left / 100) * 0.0065,
  };
}

/** Ước lượng quãng đường (m) và thời gian đi bộ (phút) từ một nhà xe tới một tòa học */
export function estimateWalkToBuilding(
  parking: ParkingCandidateInput,
  building: Pick<BuildingDto, "lat" | "lng">,
): { minutes: number; meters: number } {
  const pCoord = resolveParkingCoords(parking);
  const straightMeters = haversineMeters(pCoord, building);
  const walkMeters = Math.max(
    40,
    Math.round((straightMeters * RECOMMENDATION_THRESHOLDS.campusDetourFactor) / 5) * 5,
  );
  const walkMinutes = Math.max(
    1,
    Math.round(walkMeters / RECOMMENDATION_THRESHOLDS.walkMetersPerMinute),
  );
  return { minutes: walkMinutes, meters: walkMeters };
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

/** Chọn 3 khung giờ vào lớp sắp tới so với thời điểm hiện tại và chọn sẵn giờ gần nhất */
export function getUpcomingClassTimes(now = new Date()): {
  chips: string[];
  nearest: string;
} {
  const all = [...ALL_CLASS_TIMES];
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const upcoming = all.filter((hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m >= nowMinutes - 5;
  });

  const ordered = [...upcoming, ...all];
  const chips = Array.from(new Set(ordered)).slice(0, 3);
  return {
    chips,
    nearest: chips[0] ?? all[0],
  };
}

export function getBuildingsList(): BuildingDto[] {
  // TODO: đọc từ bảng buildings trên Supabase khi nhóm ghép cơ sở dữ liệu chung.
  return HUST_BUILDINGS;
}

function getCurrentParkingCandidates(): ParkingCandidateInput[] {
  // TODO: đọc trạng thái nhà xe thời gian thực từ Supabase / service của Chức năng 1-2 khi ghép backend nhóm.
  return parkingLots;
}

/** Tính danh sách 1 Đề xuất + 2 Dự phòng + danh sách nhà xe đã đầy bị ẩn cho tòa học và giờ vào lớp */
export function getRecommendationsForBuilding(params: {
  buildingId: string;
  classTime: string;
  parkings?: ParkingCandidateInput[];
}): RecommendationsResponseDto | null {
  const buildings = getBuildingsList();
  const building = buildings.find((b) => b.id === params.buildingId);
  if (!building) return null;

  const candidatesSource = params.parkings ?? getCurrentParkingCandidates();

  const fullLots = candidatesSource.filter(
    (p) => p.status === "full" || p.free <= 0,
  );
  const hiddenFullParkingIds = fullLots.map((p) => p.id);
  const hiddenFullNames = fullLots.map((p) => p.name);

  const scored = candidatesSource
    .filter((p) => p.status !== "full" && p.free > 0)
    .map((p) => {
      const walk = estimateWalkToBuilding(p, building);
      const gateWait = estimateGateWaitMinutes(p);
      const capacityPenalty = computeCapacityPenalty(p.free, p.total);
      const predictionPenalty = p.isPrediction ? 1.0 : 0;

      // Điểm chi phí tổng hợp (càng thấp càng tối ưu: đi bộ gần + qua cổng nhanh + dư chỗ trống)
      const score =
        Number(
          (
            walk.minutes +
            gateWait * RECOMMENDATION_THRESHOLDS.gateWaitWeight +
            capacityPenalty +
            predictionPenalty
          ).toFixed(2),
        );

      const totalLeadMinutes =
        walk.minutes + gateWait + RECOMMENDATION_THRESHOLDS.classBufferMinutes;
      const arriveBefore = subtractMinutesFromHHMM(
        params.classTime,
        totalLeadMinutes,
      );

      return {
        parking: p,
        walk,
        gateWait,
        arriveBefore,
        score,
      };
    })
    .sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      if (a.walk.minutes !== b.walk.minutes) {
        return a.walk.minutes - b.walk.minutes;
      }
      return b.parking.free - a.parking.free;
    })
    .slice(0, 3);

  const items: RecommendationItemDto[] = scored.map((entry, index) => ({
    parkingId: entry.parking.id,
    kind: index === 0 ? "Đề xuất" : `Dự phòng ${index}`,
    isPrimary: index === 0,
    name: entry.parking.name,
    status: entry.parking.status,
    isPrediction: entry.parking.isPrediction,
    walkMinutes: entry.walk.minutes,
    walkMeters: entry.walk.meters,
    free: entry.parking.free,
    total: entry.parking.total,
    gateSummary: entry.parking.gateSummary,
    estimatedGateWaitMinutes: Math.ceil(entry.gateWait),
    arriveBefore: entry.arriveBefore,
    score: entry.score,
  }));

  return {
    buildingId: building.id,
    buildingName: building.name,
    classTime: params.classTime,
    items,
    hiddenFullParkingIds,
    hiddenFullNames,
  };
}
