// Kiểu dữ liệu dùng chung cho Frontend và Backend (tích hợp 7 nhà xe thật + API).

import type { ParkingStatus } from "@/lib/status";

export type Coordinates = {
  lat: number;
  lng: number;
};

export type GateDto = {
  id: string;
  name: string;
  status: ParkingStatus;
  label: string;
  perMinute: number;
  avgHeadwaySec: number | null;
  updatedAt: string;
};

export type WalkEstimate = {
  minutes: number;
  meters: number;
};

export type ParkingSummaryDto = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  areaM2: number;
  status: ParkingStatus;
  free: number;
  total: number;
  isPrediction: boolean;
  updatedAt: string;
  updatedLabel: string;
  gateSummary: string;
  gates: GateDto[];
  price: string;
  hours: string;
  vehicles: string;
  walk: WalkEstimate;
  walkFromUser: WalkEstimate | null;
};

export type RoutePlanDto = {
  fromLabel: string;
  parkingId: string;
  parkingName: string;
  buildingId: string | null;
  buildingName: string | null;
  /** Thời gian đi xe từ vị trí hiện tại đến nhà xe (null nếu chưa có vị trí người dùng) */
  rideMinutes: number | null;
  /** Thời gian nếu đi bộ trực tiếp từ vị trí hiện tại đến tòa đích */
  directWalkFromUser: WalkEstimate | null;
  /** Thời gian đi bộ từ vị trí hiện tại đến nhà xe */
  walkToParking: WalkEstimate | null;
  /** Thời gian đi bộ từ nhà xe đến tòa đích */
  walkToBuilding: WalkEstimate;
  /** Tổng thời gian hiển thị trên thanh chỉ đường */
  totalMinutes: number;
  totalMeters: number;
  arriveBefore: string;
  /** Các điểm tọa độ vẽ đường trên bản đồ */
  toParkingPath: Coordinates[];
  toBuildingPath: Coordinates[];
  fullPath: Coordinates[];
};

export type SwipeEventRecord = {
  id: string;
  parkingId: string;
  gateId: string;
  direction: "in" | "out";
  timestamp: number;
};

export type ReportRecord = {
  id: string;
  parkingId: string;
  answer: "fast" | "slow";
  timestamp: number;
};
