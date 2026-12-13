// Kiểu dữ liệu dùng chung cho Frontend và Backend (7 chức năng ParkHust).

import type { ParkingStatus } from "@/lib/status";

export type Coordinates = {
  lat: number;
  lng: number;
};

export type BuildingDto = {
  id: string;
  name: string;
  fullName: string;
  lat: number;
  lng: number;
  defaultSaved?: boolean;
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
  walkToBuilding: WalkEstimate;
  walkFromUser: WalkEstimate | null;
};

export type HourlyForecastPoint = {
  hour: number;
  level: number;
};

export type CrowdForecastDto = {
  parkingId: string;
  dayLabel: string;
  isPrediction: boolean;
  currentHour: number;
  hours: HourlyForecastPoint[];
};

export type RecommendationItemDto = {
  parkingId: string;
  kind: string;
  isPrimary: boolean;
  name: string;
  status: ParkingStatus;
  isPrediction: boolean;
  walkMinutes: number;
  walkMeters: number;
  free: number;
  total: number;
  gateSummary: string;
  arriveBefore: string;
};

export type RecommendationsResponseDto = {
  buildingId: string;
  buildingName: string;
  classTime: string;
  items: RecommendationItemDto[];
  hiddenFullNames: string[];
};

export type RoutePlanDto = {
  fromLabel: string;
  parkingId: string;
  parkingName: string;
  buildingId: string | null;
  buildingName: string | null;
  /** Thời gian đi xe từ vị trí hiện tại đến nhà xe (null nếu không có vị trí người dùng) */
  rideMinutes: number | null;
  /** Thời gian nếu đi bộ trực tiếp từ vị trí hiện tại đến đích (chức năng 7) */
  directWalkFromUser: WalkEstimate | null;
  /** Thời gian đi bộ từ vị trí hiện tại đến nhà xe */
  walkToParking: WalkEstimate | null;
  /** Thời gian đi bộ từ nhà xe đến tòa đích */
  walkToBuilding: WalkEstimate;
  /** Tổng thời gian hiển thị trên thanh chỉ đường */
  totalMinutes: number;
  totalMeters: number;
  arriveBefore: string;
  /** Các điểm tọa độ vẽ đường trên bản đồ: đến nhà xe + từ nhà xe sang tòa */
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
