// Dùng chung – Khai báo 3 chế độ demo và dữ liệu giờ cao điểm cho kịch bản vấn đáp.

import type { ParkingLotId } from "@/lib/contracts/campus";
import type { ParkingStatus } from "@/lib/status";

export type DemoScreenState = "default" | "rush-hour" | "after-parking";

export type DemoStateOption = {
  id: DemoScreenState;
  label: string;
  description: string;
};

export const DEMO_SCREEN_STATES: DemoStateOption[] = [
  {
    id: "default",
    label: "Mặc định",
    description: "Trạng thái ban đầu khi mở web, chưa chọn tòa học để tự chọn.",
  },
  {
    id: "rush-hour",
    label: "Giờ cao điểm",
    description: "C7 hết chỗ, D3 – D5 còn 1 chỗ, C5 còn 172 chỗ (Thoáng). Reset mỗi lần bật.",
  },
  {
    id: "after-parking",
    label: "Sau khi gửi xe",
    description: "Hiện pop-up hỏi tình trạng hàng chờ của nhà xe vừa gửi.",
  },
];

export type RushHourPreset = {
  status: ParkingStatus;
  gateStatus: Exclude<ParkingStatus, "full">;
  free: number;
  perMinute: number;
  inflowLast2Min: number;
};

/** Kịch bản giờ cao điểm (10 phút trước vào lớp): chọn tòa C7 → C7 hết chỗ, D3-5 còn 1 chỗ, C5 (172 chỗ) phù hợp nhất */
export const RUSH_HOUR_PRESETS: Record<ParkingLotId, RushHourPreset> = {
  c7: {
    status: "full",
    gateStatus: "jammed",
    free: 0,
    perMinute: 0,
    inflowLast2Min: 0,
  },
  "d3-d5": {
    status: "jammed",
    gateStatus: "jammed",
    free: 1,
    perMinute: 10,
    inflowLast2Min: 7,
  },
  c5: {
    status: "available",
    gateStatus: "available",
    free: 172,
    perMinute: 3,
    inflowLast2Min: 2,
  },
  b6: {
    status: "available",
    gateStatus: "available",
    free: 280,
    perMinute: 2,
    inflowLast2Min: 1,
  },
  b1: {
    status: "available",
    gateStatus: "available",
    free: 240,
    perMinute: 3,
    inflowLast2Min: 2,
  },
  "d7-d9": {
    status: "busy-soon",
    gateStatus: "busy-soon",
    free: 200,
    perMinute: 6,
    inflowLast2Min: 4,
  },
  "d4-6-8": {
    status: "busy-soon",
    gateStatus: "busy-soon",
    free: 190,
    perMinute: 5,
    inflowLast2Min: 4,
  },
  b13: {
    status: "jammed",
    gateStatus: "jammed",
    free: 20,
    perMinute: 8,
    inflowLast2Min: 6,
  },
};

export function parseDemoScreenState(raw: string | null): DemoScreenState | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return DEMO_SCREEN_STATES.some((item) => item.id === normalized)
    ? (normalized as DemoScreenState)
    : null;
}
