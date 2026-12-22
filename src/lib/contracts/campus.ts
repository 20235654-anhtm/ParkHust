// Chức năng 1, 3, 6 – Contract dữ liệu nền khuôn viên HUST: nhà xe, tòa học, tọa độ, diện tích.
// Đây là nơi DUY NHẤT khai báo các giá trị này; web, API và đề xuất đều import từ đây.
// Nguồn: © OpenStreetMap contributors (ODbL), lấy ngày 20/12/2026.
// Tọa độ là tâm đường bao; diện tích tính từ đường bao vẽ trên bản đồ, chưa đo thực địa.

export type LatLng = { lat: number; lng: number };

/** Diện tích trung bình 1 xe máy, gồm cả lối đi (m²). Số tham khảo 2,5–3 m², nhóm cần chốt. */
export const MOTORBIKE_AREA_M2 = 2.5;

/** Sức chứa ước tính từ diện tích bãi */
export function estimateCapacity(areaM2: number): number {
  return Math.floor(areaM2 / MOTORBIKE_AREA_M2);
}

export type VehicleType = "motorbike" | "bicycle";

const VEHICLE_LABELS: Record<VehicleType, string> = {
  motorbike: "Xe máy",
  bicycle: "Xe đạp",
};

/** Ví dụ: "Xe máy, xe đạp" */
export function formatVehicleTypes(types: readonly VehicleType[]): string {
  const text = types.map((type) => VEHICLE_LABELS[type].toLowerCase()).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Giờ mở cửa mặc định */
export const DEFAULT_PARKING_HOURS = "06:00 – 21:30";

/** B6 và B1 giá cố định 3.000đ; các nhà xe còn lại 3.000đ mặc định, 2.000đ với thẻ sinh viên */
export function formatParkingPrice(lotId: string): string {
  if (lotId === "b1" || lotId === "b6") {
    return "3.000đ / lượt";
  }
  return "3.000đ (2.000đ thẻ sinh viên)";
}

type ParkingLot = LatLng & {
  id: string;
  name: string;
  areaM2: number;
  /** Theo OpenStreetMap: 7 bãi xe máy, riêng khu D7 – D9 có thêm một bãi xe đạp */
  vehicleTypes: readonly VehicleType[];
};

// TODO: xác nhận thực địa loại xe, diện tích, số cổng, giá vé, giờ mở cửa (OpenStreetMap không có).
// Thứ tự sức chứa tối đa thực tế: C7 (1500) > D3 – D5 (1300) > D7 – D9 (900) = D4-6-8 (900) > B6 (600) > B1 (500) > C5 (400) > B13 (250).
export const PARKING_LOTS = [
  { id: "c5", name: "Nhà xe C5", lat: 21.00558, lng: 105.84421, areaM2: 1000, vehicleTypes: ["motorbike"] },
  { id: "c7", name: "Nhà xe C7", lat: 21.00524, lng: 105.84486, areaM2: 3750, vehicleTypes: ["motorbike"] },
  { id: "b1", name: "Nhà xe B1", lat: 21.00479, lng: 105.84608, areaM2: 1250, vehicleTypes: ["motorbike"] },
  { id: "b6", name: "Nhà xe B6", lat: 21.00661, lng: 105.84646, areaM2: 1500, vehicleTypes: ["motorbike"] },
  { id: "b13", name: "Nhà xe B13", lat: 21.00642, lng: 105.84761, areaM2: 625, vehicleTypes: ["motorbike"] },
  // OpenStreetMap vẽ D3 – D5 thành 3 mảnh cùng tên, ở đây gộp làm một.
  { id: "d3-d5", name: "Nhà xe D3 – D5", lat: 21.0044, lng: 105.84502, areaM2: 3250, vehicleTypes: ["motorbike"] },
  { id: "d4-6-8", name: "Nhà xe D4-6-8", lat: 21.00454, lng: 105.84256, areaM2: 2250, vehicleTypes: ["motorbike"] },
  { id: "d7-d9", name: "Nhà xe D7 – D9", lat: 21.00405, lng: 105.84412, areaM2: 2250, vehicleTypes: ["motorbike", "bicycle"] },
] as const satisfies readonly ParkingLot[];

/** Mã nhà xe hợp lệ; gõ sai mã sẽ báo lỗi ngay khi build */
export type ParkingLotId = (typeof PARKING_LOTS)[number]["id"];

export const BUILDINGS = [
  { id: "b1", name: "B1", subtitle: "Tòa B1", lat: 21.00451, lng: 105.84661 },
  { id: "c1", name: "C1", subtitle: "Tòa C1", lat: 21.00703, lng: 105.84317 },
  { id: "c2", name: "C2", subtitle: "Hội trường C2", lat: 21.0064, lng: 105.84232 },
  { id: "c3", name: "C3", subtitle: "Tòa C3", lat: 21.00657, lng: 105.84399 },
  { id: "c3b", name: "C3b", subtitle: "Tòa C3b", lat: 21.00663, lng: 105.84484 },
  { id: "c4", name: "C4", subtitle: "Tòa C4", lat: 21.00618, lng: 105.84405 },
  { id: "c4b", name: "C4b", subtitle: "Tòa C4b", lat: 21.00637, lng: 105.8443 },
  { id: "c5", name: "C5", subtitle: "Tòa C5", lat: 21.00577, lng: 105.84403 },
  { id: "c6", name: "C6", subtitle: "Tòa C6", lat: 21.00619, lng: 105.84502 },
  { id: "c7", name: "C7", subtitle: "Tòa C7", lat: 21.00559, lng: 105.84507 },
  { id: "c9", name: "C9", subtitle: "Tòa C9", lat: 21.00583, lng: 105.84217 },
  { id: "c10", name: "C10", subtitle: "Tòa C10", lat: 21.00545, lng: 105.84405 },
  { id: "c10b", name: "C10b", subtitle: "Tòa C10b", lat: 21.00539, lng: 105.84449 },
  { id: "c15", name: "C15", subtitle: "Tòa C15", lat: 21.00604, lng: 105.84541 },
  { id: "d2a", name: "D2A", subtitle: "Tòa D2A", lat: 21.00485, lng: 105.84255 },
  { id: "d2b", name: "D2B", subtitle: "Tòa D2B", lat: 21.00478, lng: 105.84289 },
  { id: "d3", name: "D3", subtitle: "Giảng đường D3", lat: 21.00476, lng: 105.845 },
  { id: "d3-5", name: "D3-5", subtitle: "Giảng đường D3-5", lat: 21.00453, lng: 105.84528 },
  { id: "d4", name: "D4", subtitle: "Tòa D4", lat: 21.00423, lng: 105.84211 },
  { id: "d5", name: "D5", subtitle: "Giảng đường D5", lat: 21.00435, lng: 105.84494 },
  { id: "d6", name: "D6", subtitle: "Giảng đường D6", lat: 21.00432, lng: 105.84271 },
  { id: "d7", name: "D7", subtitle: "Tòa D7", lat: 21.00408, lng: 105.8449 },
  { id: "d8", name: "D8", subtitle: "Giảng đường D8", lat: 21.00395, lng: 105.84267 },
  { id: "d9", name: "D9", subtitle: "Giảng đường D9", lat: 21.00381, lng: 105.84416 },
  { id: "tc", name: "TC", subtitle: "Tòa TC", lat: 21.00276, lng: 105.84645 },
  { id: "tqb", name: "TQB", subtitle: "Thư viện Tạ Quang Bửu", lat: 21.00442, lng: 105.84413 },
] as const;

export type BuildingId = (typeof BUILDINGS)[number]["id"];
