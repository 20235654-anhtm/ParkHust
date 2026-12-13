// Chức năng 5 – Mức đông dự đoán theo ngày trong tuần và khung giờ khi chưa có báo cáo/quẹt thẻ mới.

import { PARKHUST_CONFIG } from "@/lib/config";
import type { SeedParkingConfig } from "@/lib/services/campus-data";
import type { ParkingStatus } from "@/lib/status";
import type { CrowdForecastDto, GateDto } from "@/types/parking";

const VIETNAMESE_DAYS = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
] as const;

/** Đường cong mức đông cơ sở theo giờ học HUST (6h -> 21h) cho ngày thường */
const BASE_HOURLY_LOAD: Record<number, number> = {
  6: 48,
  7: 86,
  8: 94,
  9: 82,
  10: 66,
  11: 54,
  12: 76,
  13: 88,
  14: 80,
  15: 70,
  16: 58,
  17: 45,
  18: 34,
  19: 26,
  20: 18,
  21: 10,
};

/** Hệ số mức đông theo Thứ trong tuần (0 = CN, 1 = Thứ Hai ... 6 = Thứ Bảy) */
const DAY_OF_WEEK_FACTOR: Record<number, number> = {
  0: 0.35, // Chủ Nhật ít lớp
  1: 1.0, // Thứ Hai đông nhất
  2: 0.96,
  3: 0.94,
  4: 0.95,
  5: 0.9,
  6: 0.58, // Thứ Bảy học bù / thí nghiệm
};

export function getVietnameseDayLabel(date: Date): string {
  return VIETNAMESE_DAYS[date.getDay()];
}

export function formatHHMM(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

/** Tính % mức đông lịch sử trung bình của một nhà xe tại (thứ, giờ) */
export function computeHistoricalLoadPercent(
  parking: SeedParkingConfig,
  dayOfWeek: number,
  hour: number,
): number {
  const clampedHour = Math.min(21, Math.max(6, hour));
  const base = BASE_HOURLY_LOAD[clampedHour] ?? 30;
  const dayFactor = DAY_OF_WEEK_FACTOR[dayOfWeek] ?? 0.9;
  // Dịch nhẹ đỉnh cao điểm tùy nhà xe để phản ánh đặc thù từng cổng
  const raw = base * dayFactor * (0.72 + 0.34 * parking.peakBias);
  return Math.max(8, Math.min(98, Math.round(raw)));
}

/** Biểu đồ mức đông dự đoán trong ngày (6h–17h) cho một nhà xe */
export function buildParkingForecast(
  parking: SeedParkingConfig,
  now: Date,
  isPrediction: boolean,
): CrowdForecastDto {
  const dayOfWeek = now.getDay();
  const dayLabel = getVietnameseDayLabel(now);
  const rawHour = now.getHours();
  const currentHour = Math.min(17, Math.max(6, rawHour));

  const hours = [];
  for (let h = 6; h <= 17; h++) {
    hours.push({
      hour: h,
      level: computeHistoricalLoadPercent(parking, dayOfWeek, h),
    });
  }

  return {
    parkingId: parking.id,
    dayLabel,
    isPrediction,
    currentHour,
    hours,
  };
}

/** Sinh trạng thái dự đoán theo Thứ + khung giờ khi nhà xe chưa có quẹt thẻ hay báo cáo mới */
export function predictParkingState(parking: SeedParkingConfig, now: Date): {
  status: ParkingStatus;
  free: number;
  total: number;
  gateSummary: string;
  gates: GateDto[];
  updatedAt: string;
  updatedLabel: string;
} {
  const total = Math.floor(parking.areaSqm / parking.bikeAreaSqm);
  const dayOfWeek = now.getDay();
  // Nếu mở web lúc đêm khuya (ngoài 6h–21h), lấy khung giờ cao điểm sáng 07:00 của ngày đó để dự đoán có ý nghĩa
  const effectiveHour =
    now.getHours() >= 6 && now.getHours() <= 21 ? now.getHours() : 7;
  const loadPercent = computeHistoricalLoadPercent(parking, dayOfWeek, effectiveHour);

  const occupied = Math.min(total, Math.round((total * loadPercent) / 100));
  const free = Math.max(0, total - occupied);
  const freeRatio = total > 0 ? free / total : 0;

  // Mức đông ở cổng theo lịch sử khung giờ + hệ số nghẽn cổng của nhà xe
  const gatePressure = (loadPercent / 100) * (0.55 + 0.65 * parking.gateCongestionBias);

  let status: ParkingStatus;
  let gateSummary: string;
  let perMinute: number;

  if (freeRatio <= PARKHUST_CONFIG.capacity.fullFreeRatio || free === 0) {
    status = "full";
    gateSummary = "dự kiến hết chỗ";
    perMinute = 0;
  } else if (gatePressure >= 0.68) {
    status = "jammed";
    gateSummary = "đang tắc";
    perMinute = 11;
  } else if (
    gatePressure >= 0.48 ||
    freeRatio <= PARKHUST_CONFIG.capacity.lowFreeRatio
  ) {
    status = "busy-soon";
    gateSummary = "hơi đông";
    perMinute = 8;
  } else {
    status = "available";
    gateSummary = "vào nhanh";
    perMinute = 5;
  }

  const slotLabel = `${String(effectiveHour).padStart(2, "0")}:00`;
  const dayLabel = getVietnameseDayLabel(now);
  const updatedLabel = `Dự đoán theo ${dayLabel}, ${slotLabel}`;

  const gates: GateDto[] = parking.gates.map((g, idx) => {
    const isSecondary = idx > 0 && status !== "full";
    const gStatus: ParkingStatus = isSecondary
      ? status === "jammed"
        ? "busy-soon"
        : "available"
      : status;
    const gLabel =
      gStatus === "full"
        ? "Đã đầy"
        : gStatus === "jammed"
          ? "Đang tắc"
          : gStatus === "busy-soon"
            ? "Hơi đông"
            : "Vào nhanh";
    return {
      id: g.id,
      name: g.name,
      status: gStatus,
      label: gLabel,
      perMinute: isSecondary ? Math.max(2, Math.round(perMinute * 0.55)) : perMinute,
      avgHeadwaySec: null,
      updatedAt: `Dự đoán ${slotLabel}`,
    };
  });

  return {
    status,
    free,
    total,
    gateSummary,
    gates,
    updatedAt: slotLabel,
    updatedLabel,
  };
}
