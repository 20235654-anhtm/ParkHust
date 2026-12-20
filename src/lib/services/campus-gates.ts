// Cấu hình cổng, giờ mở, giá vé và đồ thị đường đi nội bộ HUST cho 7 nhà xe chính thức.
// Tọa độ & diện tích luôn lấy trực tiếp từ @/lib/contracts/campus (không khai báo lặp).

import {
  MOTORBIKE_AREA_M2,
  PARKING_LOTS,
  estimateCapacity,
  type ParkingLotId,
} from "@/lib/contracts/campus";
import type { Coordinates } from "@/types/parking";

export type GateConfig = {
  id: string;
  name: string;
  /** Khoảng cách quẹt ngắn nhất thực tế của cổng (giây/xe) */
  minHeadwaySec: number;
};

export type ParkingRuntimeConfig = {
  id: ParkingLotId;
  name: string;
  lat: number;
  lng: number;
  areaM2: number;
  capacity: number;
  vehicleAreaM2: number;
  price: string;
  hours: string;
  vehicles: string;
  gates: GateConfig[];
  /** Hệ số đông đặc trưng khi rơi về dự đoán cục bộ */
  peakBias: number;
};

/** Vị trí mẫu mặc định của người dùng (trung tâm khuôn viên HUST) khi chưa cấp GPS */
export const DEFAULT_CAMPUS_USER_LOCATION: Coordinates & { accuracy: number } = {
  lat: 21.0052,
  lng: 105.8434,
  accuracy: 25,
};

const LOT_GATES: Record<ParkingLotId, { gates: GateConfig[]; peakBias: number }> = {
  c5: {
    gates: [{ id: "c5-main", name: "Cổng chính", minHeadwaySec: 5.4 }],
    peakBias: 0.6,
  },
  b1: {
    gates: [
      { id: "b1-main", name: "Cổng chính", minHeadwaySec: 5.4 },
      { id: "b1-sub", name: "Cổng phụ", minHeadwaySec: 5.8 },
    ],
    peakBias: 0.9,
  },
  b6: {
    gates: [{ id: "b6-main", name: "Cổng chính", minHeadwaySec: 5.5 }],
    peakBias: 0.5,
  },
  b13: {
    gates: [{ id: "b13-main", name: "Cổng chính", minHeadwaySec: 5.6 }],
    peakBias: 1.0,
  },
  "d3-d5": {
    gates: [
      { id: "d3-d5-main", name: "Cổng chính", minHeadwaySec: 5.2 },
      { id: "d3-d5-sub", name: "Cổng phụ", minHeadwaySec: 5.5 },
    ],
    peakBias: 0.78,
  },
  "d4-6-8": {
    gates: [{ id: "d4-6-8-main", name: "Cổng chính", minHeadwaySec: 5.4 }],
    peakBias: 0.92,
  },
  "d7-d9": {
    gates: [{ id: "d7-d9-main", name: "Cổng chính", minHeadwaySec: 5.5 }],
    peakBias: 0.58,
  },
};

export const CAMPUS_PARKING_CONFIGS: ParkingRuntimeConfig[] = PARKING_LOTS.map(
  (lot) => ({
    ...lot,
    capacity: estimateCapacity(lot.areaM2),
    vehicleAreaM2: MOTORBIKE_AREA_M2,
    price: "3.000đ / lượt (mẫu)",
    hours: "06:00 – 21:30 (mẫu)",
    vehicles: "Xe máy, xe đạp (mẫu)",
    gates: LOT_GATES[lot.id].gates,
    peakBias: LOT_GATES[lot.id].peakBias,
  }),
);

/** Nút giao thông & lối đi bộ chính trong và quanh khuôn viên HUST */
export type CampusGraphNode = {
  id: string;
  lat: number;
  lng: number;
};

export const CAMPUS_GRAPH_NODES: CampusGraphNode[] = [
  // Trục Giải Phóng (Tây)
  { id: "gp-north", lat: 21.0064, lng: 105.8413 },
  { id: "gp-mid", lat: 21.0046, lng: 105.8414 },
  { id: "gp-south", lat: 21.0031, lng: 105.8416 },
  // Trục nội bộ Tây (C9 - C2 - D2 - D4 - D6 - D8)
  { id: "in-c2", lat: 21.0063, lng: 105.8424 },
  { id: "in-c9", lat: 21.0057, lng: 105.8423 },
  { id: "in-d468", lat: 21.0046, lng: 105.8425 },
  { id: "in-d8", lat: 21.0039, lng: 105.8427 },
  // Trục trung tâm (C1 - C3 - C5 - TQB - D7-D9)
  { id: "in-c1", lat: 21.0069, lng: 105.8433 },
  { id: "in-c3", lat: 21.0064, lng: 105.8441 },
  { id: "in-c5", lat: 21.0056, lng: 105.8442 },
  { id: "in-tqb", lat: 21.0045, lng: 105.8441 },
  { id: "in-d79", lat: 21.0039, lng: 105.8442 },
  // Trục Đông (C7 - D3-D5 - B1 - B6 - B13 - TC)
  { id: "in-b6", lat: 21.0066, lng: 105.8463 },
  { id: "in-b13", lat: 21.0064, lng: 105.8474 },
  { id: "in-c7", lat: 21.0056, lng: 105.8453 },
  { id: "in-d35", lat: 21.0045, lng: 105.8451 },
  { id: "in-b1", lat: 21.0047, lng: 105.8462 },
  // Trục Lê Thanh Nghị (Nam)
  { id: "ltn-west", lat: 21.0031, lng: 105.8432 },
  { id: "ltn-mid", lat: 21.0030, lng: 105.8446 },
  { id: "ltn-tc", lat: 21.0028, lng: 105.8464 },
];

export const CAMPUS_GRAPH_EDGES: [string, string][] = [
  ["gp-north", "gp-mid"],
  ["gp-mid", "gp-south"],
  ["gp-north", "in-c2"],
  ["gp-mid", "in-d468"],
  ["gp-south", "ltn-west"],

  ["in-c2", "in-c9"],
  ["in-c9", "in-d468"],
  ["in-d468", "in-d8"],
  ["in-d8", "ltn-west"],

  ["in-c2", "in-c1"],
  ["in-c1", "in-c3"],
  ["in-c3", "in-c5"],
  ["in-c9", "in-c5"],
  ["in-c5", "in-tqb"],
  ["in-d468", "in-tqb"],
  ["in-tqb", "in-d79"],
  ["in-d8", "in-d79"],
  ["in-d79", "ltn-mid"],
  ["in-d79", "ltn-west"],

  ["in-c3", "in-b6"],
  ["in-b6", "in-b13"],
  ["in-c5", "in-c7"],
  ["in-c7", "in-b6"],
  ["in-c7", "in-d35"],
  ["in-tqb", "in-d35"],
  ["in-d35", "in-b1"],
  ["in-d35", "in-d79"],
  ["in-b1", "in-b13"],
  ["in-b1", "ltn-tc"],
  ["ltn-mid", "ltn-tc"],
];
