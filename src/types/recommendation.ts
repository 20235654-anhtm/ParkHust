// Kiểu dữ liệu dùng chung FE + BE cho Chức năng 3: Đề xuất nhà xe theo tòa học đã lưu.

import type { ParkingStatus } from "@/lib/status";

export type BuildingDto = {
  id: string;
  name: string;
  /** Tên mô tả đầy đủ để tìm kiếm dễ hơn trong BuildingPicker */
  subtitle?: string;
  /** Tọa độ thực tế trên OpenStreetMap */
  lat: number;
  lng: number;
  /** Tòa được đánh dấu lưu mặc định lần đầu */
  saved: boolean;
};

export type RecommendationItemDto = {
  parkingId: string;
  /** Thứ tự phù hợp, 1 là phù hợp nhất; null khi nhà xe hết chỗ */
  rank: number | null;
  name: string;
  status: ParkingStatus;
  isPrediction: boolean;
  walkMinutes: number;
  walkMeters: number;
  free: number;
  total: number;
  gateSummary: string;
  /** "Vừa có người báo" hoặc chuỗi rỗng */
  reportNote: string;
  /** null khi nhà xe hết chỗ */
  estimatedGateWaitMinutes: number | null;
  /** null khi không có giờ vào lớp hoặc nhà xe hết chỗ */
  arriveBefore: string | null;
  /** Càng thấp càng phù hợp; null khi nhà xe hết chỗ */
  score: number | null;
};

export type RecommendationsResponseDto = {
  buildingId: string;
  buildingName: string;
  /** null khi hỏi nhà xe phù hợp lúc này */
  classTime: string | null;
  /** Ngày học YYYY-MM-DD */
  classDate: string;
  /** Đủ mọi nhà xe, phù hợp nhất đứng đầu, hết chỗ nằm cuối */
  items: RecommendationItemDto[];
  /** Nguồn dữ liệu trả về để thuận tiện kiểm tra tích hợp Supabase */
  dataSource?: "supabase" | "supabase+fallback" | "local";
};
