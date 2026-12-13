// Dùng chung cho mọi chức năng: 4 trạng thái nhà xe + nhãn + màu.
// Chỉ khai báo ở đây, component khác import từ file này.

export type ParkingStatus = "full" | "jammed" | "busy-soon" | "available";

type StatusStyle = {
  label: string;
  /** Nền đậm (huy hiệu P, cột biểu đồ) */
  bg: string;
  /** Nền nhạt + chữ (Badge) */
  badge: string;
  /** Màu thanh Progress trong CapacityBar */
  progress: string;
};

// TODO: chốt ngưỡng (bao nhiêu % là "Sắp tắc"…) – xem mục 5 file thiết kế.
export const PARKING_STATUS: Record<ParkingStatus, StatusStyle> = {
  full: {
    label: "Đã đầy",
    bg: "bg-gray-400",
    badge: "bg-gray-100 text-gray-700",
    progress: "[&_[data-slot=progress-indicator]]:bg-gray-400",
  },
  jammed: {
    label: "Đang tắc",
    bg: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    progress: "[&_[data-slot=progress-indicator]]:bg-red-500",
  },
  "busy-soon": {
    label: "Sắp tắc",
    bg: "bg-yellow-400",
    badge: "bg-yellow-100 text-yellow-800",
    progress: "[&_[data-slot=progress-indicator]]:bg-yellow-400",
  },
  available: {
    label: "Còn chỗ",
    bg: "bg-green-500",
    badge: "bg-green-100 text-green-700",
    progress: "[&_[data-slot=progress-indicator]]:bg-green-500",
  },
};

/** Thứ tự hiển thị trong chú thích */
export const STATUS_ORDER: ParkingStatus[] = [
  "full",
  "jammed",
  "busy-soon",
  "available",
];
