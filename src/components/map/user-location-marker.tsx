// Chức năng 7 – Thời gian đi bộ: vị trí người dùng (chấm xanh + vòng sai số).

type UserLocationMarkerProps = {
  top: number;
  left: number;
  /** Bán kính vòng sai số, px (giả) */
  accuracy: number;
};

export function UserLocationMarker({
  top,
  left,
  accuracy,
}: UserLocationMarkerProps) {
  return (
    <div
      aria-label="Vị trí của bạn"
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
      style={{ top: `${top}%`, left: `${left}%` }}
    >
      <div
        className="flex items-center justify-center rounded-full bg-blue-500/20"
        style={{ width: accuracy * 2, height: accuracy * 2 }}
      >
        <div className="size-4 rounded-full border-2 border-white bg-blue-600 shadow" />
      </div>
    </div>
  );
}
