// Dữ liệu giả tối giản, chỉ để hiển thị khung giao diện.
// Tên, tọa độ, sức chứa nhà xe lấy từ contracts/campus.ts; tình trạng và chỗ trống viết sẵn.
// TODO: thay bằng dữ liệu thật khi có backend.

import { PARKING_LOTS, estimateCapacity, type ParkingLotId } from "./contracts/campus";
import type { ParkingStatus } from "./status";

type MockGate = {
  name: string;
  status: ParkingStatus;
  label: string;
  perMinute: number;
};

type MockLotState = {
  status: ParkingStatus;
  free: number;
  isPrediction: boolean;
  gateSummary: string;
  gates: MockGate[];
};

export const lastUpdated = "06:41";
export const predictionLabel = "Dự đoán theo Thứ Hai, 06:40";
export const offlineDataTime = "06:35";

export const classTimes = ["06:45", "09:20", "12:30"];

export const userLocation = { lat: 21.0052, lng: 105.8434, accuracy: 25 };

// TODO: thay bằng số liệu thật tính từ lượt quẹt thẻ.
const LOT_STATES: Record<ParkingLotId, MockLotState> = {
  c5: {
    status: "available",
    free: 186,
    isPrediction: false,
    gateSummary: "vào nhanh",
    gates: [
      { name: "Cổng chính", status: "available", label: "Vào nhanh", perMinute: 3 },
    ],
  },
  b1: {
    status: "busy-soon",
    free: 54,
    isPrediction: false,
    gateSummary: "hơi đông",
    gates: [
      { name: "Cổng chính", status: "busy-soon", label: "Hơi đông", perMinute: 6 },
      { name: "Cổng phụ", status: "available", label: "Vào nhanh", perMinute: 2 },
    ],
  },
  b6: {
    status: "available",
    free: 310,
    isPrediction: false,
    gateSummary: "vào nhanh",
    gates: [
      { name: "Cổng chính", status: "available", label: "Vào nhanh", perMinute: 2 },
    ],
  },
  b13: {
    status: "full",
    free: 0,
    isPrediction: false,
    gateSummary: "không nhận thêm xe",
    gates: [
      { name: "Cổng chính", status: "full", label: "Đã đầy", perMinute: 0 },
    ],
  },
  "d3-d5": {
    status: "jammed",
    free: 420,
    isPrediction: false,
    gateSummary: "đang tắc",
    gates: [
      { name: "Cổng chính", status: "jammed", label: "Đang tắc", perMinute: 10 },
      { name: "Cổng phụ", status: "jammed", label: "Đang tắc", perMinute: 9 },
    ],
  },
  "d4-6-8": {
    status: "busy-soon",
    free: 39,
    isPrediction: false,
    gateSummary: "hơi đông",
    gates: [
      { name: "Cổng chính", status: "busy-soon", label: "Hơi đông", perMinute: 5 },
    ],
  },
  "d7-d9": {
    status: "available",
    free: 520,
    isPrediction: true,
    gateSummary: "vào nhanh",
    gates: [
      { name: "Cổng chính", status: "available", label: "Vào nhanh", perMinute: 4 },
    ],
  },
};

export const parkingLots = PARKING_LOTS.map((lot) => ({
  ...lot,
  ...LOT_STATES[lot.id],
  total: estimateCapacity(lot.areaM2),
  price: "3.000đ / lượt (mẫu)",
  hours: "06:00 – 21:30 (mẫu)",
  vehicles: "Xe máy, xe đạp (mẫu)",
  /** Viết sẵn cho lúc chưa chọn tòa; có tòa thì page.tsx tính lại */
  walk: { minutes: 0, meters: 0 },
}));

/** Mức đông theo giờ hôm nay, % (dùng chung cho mọi nhà xe ở giai đoạn này) */
export const crowdForecast = {
  dayLabel: "Thứ Hai",
  isPrediction: true,
  currentHour: 7,
  hours: [
    { hour: 6, level: 35 },
    { hour: 7, level: 80 },
    { hour: 8, level: 95 },
    { hour: 9, level: 60 },
    { hour: 10, level: 30 },
    { hour: 11, level: 45 },
    { hour: 12, level: 70 },
    { hour: 13, level: 40 },
  ],
};

/** Tóm tắt chỉ đường viết sẵn */
export const directionsSummary = {
  from: "Vị trí của tôi",
  rideMinutes: 3,
  walkMinutes: 6,
  totalMinutes: 9,
  meters: 650,
  arriveBefore: "06:37",
};

/** Nhà xe người dùng vừa chọn, dùng cho ReportPrompt */
export const lastChosenParkingId = "d7-d9";
