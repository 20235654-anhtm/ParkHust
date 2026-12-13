// Chức năng 6 – Chỉ đường: lớp đường đi GIẢ, nối các điểm (%) bằng nét liền xanh dương.
// TODO: thay bằng Polyline trên bản đồ thật, điểm lấy từ dịch vụ tìm đường.

type RouteLayerProps = {
  /** Các điểm theo % của bản đồ giả */
  points: { top: number; left: number }[];
};

export function RouteLayer({ points }: RouteLayerProps) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 size-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline
        points={points.map((p) => `${p.left},${p.top}`).join(" ")}
        fill="none"
        stroke="#2563eb"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
