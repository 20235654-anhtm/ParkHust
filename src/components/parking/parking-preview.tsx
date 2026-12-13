// Chức năng 2 – Chi tiết nhà xe: popup nhỏ khi chạm huy hiệu, nằm ngay trên huy hiệu.

import { ChevronRightIcon } from "lucide-react";

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type ParkingPreviewProps = {
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  gateSummary: string;
  isPrediction: boolean;
  buildingName: string | null;
  walkMinutes: number;
  /** Vị trí huy hiệu trên bản đồ giả, % */
  top: number;
  left: number;
  onViewDetail: () => void;
};

export function ParkingPreview({
  name,
  status,
  free,
  total,
  gateSummary,
  isPrediction,
  buildingName,
  walkMinutes,
  top,
  left,
  onViewDetail,
}: ParkingPreviewProps) {
  return (
    // TODO: xử lý popup tràn ra mép màn hình khi huy hiệu nằm sát cạnh.
    <div
      className="absolute z-20 w-60 -translate-x-1/2 -translate-y-full"
      style={{ top: `calc(${top}% - 1.75rem)`, left: `${left}%` }}
    >
      <Card size="sm" className="shadow-lg">
        <CardContent className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 font-medium">
            {name}
            <Badge className={PARKING_STATUS[status].badge}>
              {PARKING_STATUS[status].label}
            </Badge>
            {isPrediction && <PredictionBadge />}
          </div>
          <div>
            Còn {free} / {total} chỗ
          </div>
          <div>Cổng: {gateSummary}</div>
          {buildingName && (
            <WalkTimeLabel label={`Đi bộ đến ${buildingName}`} minutes={walkMinutes} />
          )}
          <Button size="sm" className="mt-1" onClick={onViewDetail}>
            Xem chi tiết
            <ChevronRightIcon />
          </Button>
        </CardContent>
      </Card>
      {/* mũi nhọn chỉ xuống huy hiệu */}
      <div className="mx-auto size-0 border-x-8 border-t-8 border-x-transparent border-t-card" />
    </div>
  );
}
