// Chức năng 1 – Bản đồ tổng quan: huy hiệu nhà xe (chữ P + số chỗ trống, màu theo tình trạng).
// Viền nét đứt khi số liệu là dự đoán (chức năng 5).

import { cn } from "@/lib/utils";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type ParkingMarkerProps = {
  name: string;
  status: ParkingStatus;
  free: number;
  isPrediction: boolean;
  top: number;
  left: number;
  selected?: boolean;
  onClick: () => void;
};

export function ParkingMarker({
  name,
  status,
  free,
  isPrediction,
  top,
  left,
  selected = false,
  onClick,
}: ParkingMarkerProps) {
  const style = PARKING_STATUS[status];

  return (
    <button
      type="button"
      aria-label={`${name}: ${style.label}, còn ${free} chỗ`}
      onClick={onClick}
      className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
      style={{ top: `${top}%`, left: `${left}%` }}
    >
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-lg border-2 text-lg font-bold text-white shadow",
          style.bg,
          isPrediction ? "border-dashed border-gray-800" : "border-white",
          selected && "ring-2 ring-blue-600 ring-offset-2",
        )}
      >
        P
      </span>
      <span className="mt-0.5 rounded bg-white px-1 text-xs font-semibold shadow-sm">
        {free}
      </span>
    </button>
  );
}
