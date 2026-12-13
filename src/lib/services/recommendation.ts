// Chức năng 3 – Đề xuất nhà xe phù hợp theo tòa học đã lưu (đi bộ đến tòa, chỗ trống, tình trạng cổng).

import { PARKHUST_CONFIG } from "@/lib/config";
import { HUST_BUILDINGS } from "@/lib/services/campus-data";
import { getAllParkingSummaries } from "@/lib/services/parking-status";
import { subtractMinutesFromHHMM } from "@/lib/services/routing";
import type {
  Coordinates,
  ParkingSummaryDto,
  RecommendationItemDto,
  RecommendationsResponseDto,
} from "@/types/parking";

/** Điểm chi phí tổng (càng thấp càng tốt = vào lớp nhanh và an toàn chỗ trống nhất) */
function scoreParkingForBuilding(p: ParkingSummaryDto): number {
  const gateWait = PARKHUST_CONFIG.gate.estimatedWaitMinutes[p.status];
  const freeRatio = p.total > 0 ? p.free / p.total : 0;

  // Phạt thêm nếu nhà xe còn quá ít chỗ (rủi ro hết chỗ khi chạy xe tới)
  let scarcityPenalty = 0;
  if (p.free <= 20 || freeRatio <= 0.08) {
    scarcityPenalty = 5;
  } else if (p.free <= 45 || freeRatio <= 0.15) {
    scarcityPenalty = 2.5;
  }

  // Phạt nhẹ nếu là số liệu dự đoán (ưu tiên nơi có dữ liệu thời gian thực chắc chắn)
  const predictionUncertainty = p.isPrediction ? 1.5 : 0;

  return p.walkToBuilding.minutes + gateWait * 1.35 + scarcityPenalty + predictionUncertainty;
}

export function getRecommendationsForBuilding(params: {
  buildingId: string;
  classTime: string;
  userLocation?: Coordinates | null;
  now?: Date;
}): RecommendationsResponseDto | null {
  const building = HUST_BUILDINGS.find((b) => b.id === params.buildingId);
  if (!building) return null;

  const { parkings } = getAllParkingSummaries({
    buildingId: building.id,
    userLocation: params.userLocation ?? null,
    now: params.now,
  });

  const hiddenFullNames = parkings
    .filter((p) => p.status === "full" || p.free <= 0)
    .map((p) => p.name);

  const candidates = parkings
    .filter((p) => p.status !== "full" && p.free > 0)
    .sort((a, b) => scoreParkingForBuilding(a) - scoreParkingForBuilding(b))
    .slice(0, 3);

  const items: RecommendationItemDto[] = candidates.map((p, index) => {
    const kind = index === 0 ? "Đề xuất" : `Dự phòng ${index}`;
    const gateWait = PARKHUST_CONFIG.gate.estimatedWaitMinutes[p.status];
    const arriveBefore = subtractMinutesFromHHMM(
      params.classTime,
      gateWait + p.walkToBuilding.minutes + PARKHUST_CONFIG.movement.classBufferMinutes,
    );

    return {
      parkingId: p.id,
      kind,
      isPrimary: index === 0,
      name: p.name,
      status: p.status,
      isPrediction: p.isPrediction,
      walkMinutes: p.walkToBuilding.minutes,
      walkMeters: p.walkToBuilding.meters,
      free: p.free,
      total: p.total,
      gateSummary: p.gateSummary,
      arriveBefore,
    };
  });

  return {
    buildingId: building.id,
    buildingName: building.name,
    classTime: params.classTime,
    items,
    hiddenFullNames,
  };
}
