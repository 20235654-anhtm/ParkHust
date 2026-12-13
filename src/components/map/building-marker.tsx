// Chức năng 3 – Đề xuất theo tòa: đánh dấu tòa học trên bản đồ, tòa đã chọn được tô nổi bật.

import { cn } from "@/lib/utils";

type BuildingMarkerProps = {
  name: string;
  top: number;
  left: number;
  selected?: boolean;
};

export function BuildingMarker({
  name,
  top,
  left,
  selected = false,
}: BuildingMarkerProps) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-semibold",
        selected
          ? "border-blue-700 bg-blue-600 text-white shadow-md"
          : "border-slate-400 bg-white text-slate-600",
      )}
      style={{ top: `${top}%`, left: `${left}%` }}
    >
      {name}
    </div>
  );
}
