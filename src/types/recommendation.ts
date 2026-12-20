// Kiểu dữ liệu dùng chung FE + BE cho Chức năng 3: Đề xuất nhà xe theo tòa học đã lưu.

import type { ParkingStatus } from "@/lib/status";

export type BuildingDto = {
  id: string;
  name: string;
  /** Tên mô tả đầy đủ để tìm kiếm dễ hơn trong BuildingPicker */
  subtitle?: string;
  /** Tọa độ thực tế (dùng tính khoảng cách đi bộ & sẵn sàng cho bản đồ thật) */
  lat: number;
  lng: number;
  /** Vị trí % trên khung bản đồ hiện tại */
  top: number;
  left: number;
  /** Tòa được đánh dấu lưu mặc định lần đầu */
  saved: boolean;
};

export type RecommendationItemDto = {
  parkingId: string;
  /** "Đề xuất" | "Dự phòng 1" | "Dự phòng 2" */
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
  estimatedGateWaitMinutes: number;
  arriveBefore: string;
  score: number;
};

export type RecommendationsResponseDto = {
  buildingId: string;
  buildingName: string;
  classTime: string;
  items: RecommendationItemDto[];
  hiddenFullParkingIds: string[];
  hiddenFullNames: string[];
};
