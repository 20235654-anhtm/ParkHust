// Dùng chung – Khai báo các trạng thái màn hình dùng để test/demo (màn 2.8).

export type DemoScreenState =
  | "normal"
  | "no-building"
  | "loading"
  | "offline"
  | "no-location";

export type DemoStateOption = {
  id: DemoScreenState;
  label: string;
  description: string;
};

export const DEMO_SCREEN_STATES: DemoStateOption[] = [
  {
    id: "normal",
    label: "Bình thường",
    description: "Đầy đủ bản đồ, định vị và đề xuất theo tòa.",
  },
  {
    id: "no-building",
    label: "Chưa chọn tòa",
    description: "Hiện EmptyState yêu cầu chọn tòa học.",
  },
  {
    id: "loading",
    label: "Đang tải",
    description: "Hiện LoadingSkeleton trong sheet đề xuất.",
  },
  {
    id: "offline",
    label: "Mất kết nối",
    description: "Hiện ErrorState mất kết nối, giữ dữ liệu cũ.",
  },
  {
    id: "no-location",
    label: "Không lấy được vị trí",
    description: "Ẩn vị trí hiện tại, hiện ErrorState định vị.",
  },
];

export function parseDemoScreenState(raw: string | null): DemoScreenState | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return DEMO_SCREEN_STATES.some((item) => item.id === normalized)
    ? (normalized as DemoScreenState)
    : null;
}
