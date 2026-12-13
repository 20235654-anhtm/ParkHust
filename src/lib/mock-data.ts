// Dữ liệu giả tối giản, chỉ để hiển thị khung giao diện.
// Không tính toán gì: mọi con số (chỗ trống, đi bộ, đề xuất…) đều viết sẵn.
// TODO: thay bằng dữ liệu thật khi có backend.

import type { ParkingStatus } from "./status";

type MockGate = {
  name: string;
  status: ParkingStatus;
  label: string;
  perMinute: number;
};

type MockParkingLot = {
  id: string;
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  isPrediction: boolean;
  /** Vị trí trên bản đồ giả, đơn vị % */
  top: number;
  left: number;
  gateSummary: string;
  gates: MockGate[];
  price: string;
  hours: string;
  vehicles: string;
  /** Đi bộ từ nhà xe đến tòa đang chọn (viết sẵn, chưa phụ thuộc tòa) */
  walk: { minutes: number; meters: number };
};

export const lastUpdated = "06:41";
export const predictionLabel = "Dự đoán theo Thứ Hai, 06:40";
export const offlineDataTime = "06:35";

export const classTimes = ["06:45", "09:20", "12:30"];

export const buildings = [
  { id: "d8", name: "D8", saved: true, top: 22, left: 75 },
  { id: "c7", name: "C7", saved: true, top: 42, left: 32 },
  { id: "d3", name: "D3", saved: false, top: 62, left: 82 },
];

export const userLocation = { top: 74, left: 42, accuracy: 28 };

export const parkingLots: MockParkingLot[] = [
  {
    id: "a",
    name: "Nhà xe A",
    status: "jammed",
    free: 300,
    total: 800,
    isPrediction: true,
    top: 58,
    left: 66,
    gateSummary: "đang tắc",
    gates: [
      { name: "Cổng chính", status: "jammed", label: "Đang tắc", perMinute: 25 },
    ],
    price: "3.000đ / lượt (mẫu)",
    hours: "06:00 – 21:30 (mẫu)",
    vehicles: "Xe máy, xe đạp",
    walk: { minutes: 2, meters: 150 },
  },
  {
    id: "b",
    name: "Nhà xe B",
    status: "busy-soon",
    free: 15,
    total: 400,
    isPrediction: false,
    top: 40,
    left: 56,
    gateSummary: "hơi đông",
    gates: [
      { name: "Cổng chính", status: "busy-soon", label: "Hơi đông", perMinute: 18 },
      { name: "Cổng phụ", status: "available", label: "Vào nhanh", perMinute: 6 },
    ],
    price: "3.000đ / lượt (mẫu)",
    hours: "06:00 – 21:30 (mẫu)",
    vehicles: "Xe máy, xe đạp",
    walk: { minutes: 8, meters: 520 },
  },
  {
    id: "c",
    name: "Nhà xe C",
    status: "available",
    free: 120,
    total: 600,
    isPrediction: false,
    top: 24,
    left: 30,
    gateSummary: "vào nhanh",
    gates: [
      { name: "Cổng chính", status: "available", label: "Vào nhanh", perMinute: 8 },
    ],
    price: "3.000đ / lượt (mẫu)",
    hours: "06:00 – 21:30 (mẫu)",
    vehicles: "Xe máy, xe đạp",
    walk: { minutes: 6, meters: 400 },
  },
  {
    id: "d",
    name: "Nhà xe D",
    status: "full",
    free: 0,
    total: 300,
    isPrediction: false,
    top: 52,
    left: 14,
    gateSummary: "không nhận thêm xe",
    gates: [
      { name: "Cổng chính", status: "full", label: "Đã đầy", perMinute: 0 },
    ],
    price: "3.000đ / lượt (mẫu)",
    hours: "06:00 – 21:30 (mẫu)",
    vehicles: "Xe máy",
    walk: { minutes: 10, meters: 700 },
  },
];

/** Đề xuất viết sẵn: 1 đề xuất + 2 dự phòng */
export const recommendations = [
  { parkingId: "c", kind: "Đề xuất", arriveBefore: "06:37" },
  { parkingId: "a", kind: "Dự phòng 1", arriveBefore: "06:41" },
  { parkingId: "b", kind: "Dự phòng 2", arriveBefore: "06:33" },
];

/** Nhà xe đã đầy, bị ẩn khỏi danh sách đề xuất */
export const hiddenFullParkingIds = ["d"];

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
export const lastChosenParkingId = "c";
