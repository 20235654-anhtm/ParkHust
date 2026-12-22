// Dùng chung cho mọi chức năng: 4 trạng thái nhà xe + nhãn + màu.
// Chỉ khai báo ở đây, component khác import từ file này.

export type StatusLocale = "vi" | "ja" | "en";

export type ParkingStatus = "full" | "jammed" | "busy-soon" | "available";

export const STATUS_LABELS: Record<StatusLocale, Record<ParkingStatus, string>> = {
  vi: {
    full: "Hết chỗ",
    jammed: "Tắc",
    "busy-soon": "Đông",
    available: "Thoáng",
  },
  ja: {
    full: "満車",
    jammed: "混雑",
    "busy-soon": "やや混雑",
    available: "空きあり",
  },
  en: {
    full: "Full",
    jammed: "Jammed",
    "busy-soon": "Busy",
    available: "Available",
  },
};

export function getStatusLabel(
  status: ParkingStatus,
  locale: StatusLocale = "vi",
): string {
  return STATUS_LABELS[locale][status];
}

type StatusStyle = {
  /** Tên dùng chung cho nhà xe và cổng: nói vào có dễ không, số chỗ trống đã có con số riêng */
  label: string;
  /** Nền đậm (huy hiệu P, cột biểu đồ) */
  bg: string;
  /** Màu chữ trên nền đậm */
  text: string;
  /** Ký hiệu kèm theo màu, cho người khó phân biệt màu */
  symbol: string;
  /** Nền nhạt + chữ (Badge) */
  badge: string;
  /** Màu thanh Progress trong CapacityBar */
  progress: string;
};

// TODO: chốt ngưỡng (bao nhiêu % là "Đông"…) – xem mục 5 file thiết kế.
export const PARKING_STATUS: Record<ParkingStatus, StatusStyle> = {
  full: {
    label: "Hết chỗ",
    bg: "bg-gray-500",
    text: "text-white",
    symbol: "✕",
    badge: "bg-gray-100 text-gray-700",
    progress: "[&_[data-slot=progress-indicator]]:bg-gray-400",
  },
  jammed: {
    label: "Tắc",
    bg: "bg-red-600",
    text: "text-white",
    symbol: "!!",
    badge: "bg-red-100 text-red-700",
    progress: "[&_[data-slot=progress-indicator]]:bg-red-500",
  },
  "busy-soon": {
    label: "Đông",
    bg: "bg-yellow-400",
    text: "text-gray-900",
    symbol: "!",
    badge: "bg-yellow-100 text-yellow-800",
    progress: "[&_[data-slot=progress-indicator]]:bg-yellow-400",
  },
  available: {
    label: "Thoáng",
    bg: "bg-green-700",
    text: "text-white",
    symbol: "",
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

/** Báo cáo gần đây của người dùng: vào nhanh hoặc phải chờ */
export type RecentFeedback = "quick" | "wait" | null;

/** Ngưỡng tỷ lệ chỗ trống hiển thị màu trên nhãn bản đồ: >40% xanh, >15% vàng, còn lại đỏ */
export const CAPACITY_THRESHOLDS = {
  availableRatio: 0.4,
  lowRatio: 0.15,
} as const;

/** Trạng thái màu của nhãn số chỗ trống trên bản đồ dựa theo tỷ lệ chỗ trống còn lại */
export function getCapacityStatus(
  free: number,
  total: number,
  status?: ParkingStatus,
): ParkingStatus {
  if (status === "full" || free <= 0) return "full";
  if (total <= 0) return "jammed";
  const freeRatio = free / total;
  if (freeRatio > CAPACITY_THRESHOLDS.availableRatio) return "available";
  if (freeRatio > CAPACITY_THRESHOLDS.lowRatio) return "busy-soon";
  return "jammed";
}

/** Ví dụ "Cổng thoáng". Nhà xe hết chỗ thì trả chuỗi rỗng, vì tình trạng cổng không còn ý nghĩa */
export function getGateSummary(status: ParkingStatus): string {
  return status === "full" ? "" : `Cổng ${PARKING_STATUS[status].label.toLowerCase()}`;
}

/** Ghi chú khi tình trạng đang hiện khớp với báo cáo gần đây; không có thì trả chuỗi rỗng */
export function getReportNote(status: ParkingStatus, feedback: RecentFeedback): string {
  const matches =
    (feedback === "quick" && status === "available") ||
    (feedback === "wait" && (status === "busy-soon" || status === "jammed"));
  return matches ? "Vừa có người báo" : "";
}
