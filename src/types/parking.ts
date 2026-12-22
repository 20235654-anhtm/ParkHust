// Kiểu dữ liệu dùng chung FE + BE cho Chức năng 1, 2, 5, 6, 7.

import type { LatLng, VehicleType } from "@/lib/contracts/campus";
import type { ParkingStatus } from "@/lib/status";

export type QueueLevel = Exclude<ParkingStatus, "full">;

export type ParkingQueueReportCountsDto = {
  available: number;
  "busy-soon": number;
  jammed: number;
};

export type ParkingQueueSummaryDto = {
  /** Trạng thái chung (nhiều báo cáo nhất, hòa thì lấy gần nhất; hết báo cáo trong 5p thì dự đoán từ 2p) */
  status: QueueLevel;
  /** true khi không có báo cáo trong 5 phút gần nhất */
  isPrediction: boolean;
  totalReports: number;
  counts: ParkingQueueReportCountsDto;
  latestReport: {
    status: QueueLevel;
    reportedAt: string;
    minutesAgo: number;
    timeLabel: string;
  } | null;
};

export type ParkingGateDto = {
  name: string;
  status: ParkingStatus;
  perMinute: number;
};

export type ParkingLotDto = LatLng & {
  id: string;
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  isPrediction: boolean;
  gateSummary: string;
  /** "Vừa có người báo" hoặc chuỗi rỗng */
  reportNote: string;
  gates: ParkingGateDto[];
  /** Số xe quẹt thẻ vào trong 120 giây gần nhất */
  inflowLast2Min: number;
  /** Nhãn thời điểm quẹt thẻ / cập nhật chỗ trống gần nhất (VD: "Cập nhật dưới 1 phút trước") */
  capacityUpdatedLabel: string;
  /** Tổng hợp tình hình hàng chờ trong 5 phút gần nhất */
  queue: ParkingQueueSummaryDto;
  price: string;
  hours: string;
  vehicles: string;
  vehicleTypes: readonly VehicleType[];
  updatedAt: string | null;
  walk: { minutes: number; meters: number };
};

export type ParkingsResponseDto = {
  parkings: ParkingLotDto[];
  lastUpdated: string;
  predictionLabel: string;
  dataSource: "supabase" | "supabase+fallback" | "local";
};

export type CrowdForecastHourDto = {
  hour: number;
  level: number;
};

export type ParkingForecastResponseDto = {
  parkingId: string;
  dayOfWeek: number;
  dayLabel: string;
  isPrediction: boolean;
  currentHour: number;
  predictionLabel: string;
  hours: CrowdForecastHourDto[];
  dataSource: "supabase" | "local";
};

export type DirectionsStepDto = {
  instruction: string;
  distanceMeters: number;
  durationMinutes: number;
  mode: "ride" | "walk";
};

export type DirectionsResponseDto = {
  parkingId: string;
  parkingName: string;
  buildingId: string | null;
  buildingName: string | null;
  fromLabel: string;
  hasUserLocation: boolean;
  /** Có vị trí người dùng nhưng ở ngoài khu vực có dữ liệu đường: chỉ chỉ đoạn nhà xe → tòa */
  outsideCampusArea: boolean;
  ridePoints: LatLng[];
  walkPoints: LatLng[];
  allPoints: LatLng[];
  rideMinutes: number | null;
  rideMeters: number | null;
  walkMinutes: number;
  walkMeters: number;
  totalMinutes: number;
  totalMeters: number;
  steps: DirectionsStepDto[];
};
