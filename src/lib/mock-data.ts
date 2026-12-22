// Dữ liệu giả tối giản, chỉ để hiển thị khung giao diện.
// Tên, tọa độ, sức chứa nhà xe lấy từ contracts/campus.ts; tình trạng và chỗ trống viết sẵn.
// TODO: thay bằng dữ liệu thật khi có backend.

import {
  DEFAULT_PARKING_HOURS,
  PARKING_LOTS,
  estimateCapacity,
  formatParkingPrice,
  formatVehicleTypes,
  type ParkingLotId,
} from "./contracts/campus";
import {
  MOCK_INFLOW_LAST_2_MIN,
  computeQueueSummary,
} from "./services/queue-status";
import { getGateSummary, type ParkingStatus } from "./status";

type MockGate = {
  name: string;
  status: ParkingStatus;
  perMinute: number;
};

type MockLotState = {
  status: ParkingStatus;
  free: number;
  isPrediction: boolean;
  gates: MockGate[];
};

export const lastUpdated = "06:41";
export const predictionLabel = "Dự đoán theo Thứ Hai, 06:40";
export const offlineDataTime = "06:35";

/** Tọa độ mặc định: chấm xanh Trường Cơ khí – tòa C7 */
export const userLocation = { lat: 21.0059, lng: 105.84506, accuracy: 18 };

// TODO: thay bằng số liệu thật tính từ lượt quẹt thẻ.
const LOT_STATES: Record<ParkingLotId, MockLotState> = {
  c5: {
    status: "available",
    free: 172,
    isPrediction: false,
    gates: [
      { name: "Cổng chính", status: "available", perMinute: 3 },
    ],
  },
  c7: {
    status: "available",
    free: 680,
    isPrediction: false,
    gates: [
      { name: "Cổng chính", status: "available", perMinute: 4 },
    ],
  },
  b1: {
    status: "busy-soon",
    free: 52,
    isPrediction: false,
    gates: [
      { name: "Cổng chính", status: "busy-soon", perMinute: 6 },
      { name: "Cổng phụ", status: "available", perMinute: 2 },
    ],
  },
  b6: {
    status: "available",
    free: 280,
    isPrediction: false,
    gates: [
      { name: "Cổng chính", status: "available", perMinute: 2 },
    ],
  },
  b13: {
    status: "full",
    free: 0,
    isPrediction: false,
    gates: [
      { name: "Cổng chính", status: "full", perMinute: 0 },
    ],
  },
  "d3-d5": {
    status: "jammed",
    free: 340,
    isPrediction: false,
    gates: [
      { name: "Cổng chính", status: "jammed", perMinute: 10 },
      { name: "Cổng phụ", status: "jammed", perMinute: 9 },
    ],
  },
  "d4-6-8": {
    status: "busy-soon",
    free: 85,
    isPrediction: false,
    gates: [
      { name: "Cổng chính", status: "busy-soon", perMinute: 5 },
    ],
  },
  "d7-d9": {
    status: "available",
    free: 420,
    isPrediction: true,
    gates: [
      { name: "Cổng chính", status: "available", perMinute: 4 },
    ],
  },
};

const MOCK_LAST_SWIPE_MINUTES_AGO: Record<ParkingLotId, number> = {
  c5: 1,
  c7: 1,
  b1: 0,
  b6: 3,
  b13: 2,
  "d3-d5": 0,
  "d4-6-8": 4,
  "d7-d9": 1,
};

export const parkingLots = PARKING_LOTS.map((lot) => {
  const inflowLast2Min = MOCK_INFLOW_LAST_2_MIN[lot.id];
  const minutesAgo = MOCK_LAST_SWIPE_MINUTES_AGO[lot.id];
  const capacityUpdatedLabel =
    minutesAgo < 1
      ? "Cập nhật dưới 1 phút trước"
      : `Cập nhật ${minutesAgo} phút trước`;

  return {
    ...lot,
    ...LOT_STATES[lot.id],
    total: estimateCapacity(lot.areaM2),
    gateSummary: getGateSummary(LOT_STATES[lot.id].status),
    reportNote: "",
    inflowLast2Min,
    capacityUpdatedLabel,
    queue: computeQueueSummary({
      reports: [],
      inflowLast2Min,
    }),
    price: formatParkingPrice(lot.id),
    hours: DEFAULT_PARKING_HOURS,
    vehicles: formatVehicleTypes(lot.vehicleTypes),
    /** Viết sẵn cho lúc chưa chọn tòa; có tòa thì page.tsx tính lại */
    walk: { minutes: 0, meters: 0 },
  };
});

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

/** Nhà xe người dùng vừa chọn, dùng cho ReportPrompt */
export const lastChosenParkingId = "d3-d5";
