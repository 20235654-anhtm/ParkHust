// Chức năng 2 – Chi tiết nhà xe: thanh chỗ trống / tổng chỗ, đổi màu theo tình trạng.

import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type CapacityBarProps = {
  free: number;
  total: number;
  status: ParkingStatus;
};

export function CapacityBar({ free, total, status }: CapacityBarProps) {
  return (
    <div className="flex items-center gap-3">
      <Progress
        value={total > 0 ? (free / total) * 100 : 0}
        aria-label="Chỗ trống"
        className={cn(
          "flex-1 [&_[data-slot=progress-track]]:h-2.5",
          PARKING_STATUS[status].progress,
        )}
      />
      <span className="shrink-0 text-sm font-medium tabular-nums">
        {free} / {total}
      </span>
    </div>
  );
}
