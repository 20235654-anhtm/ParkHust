// Chức năng 2 – Chi tiết nhà xe: popup nhỏ khi chạm huy hiệu trên bản đồ.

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
  updatedLabel: string;
  isPrediction: boolean;
  buildingName: string | null;
  walkMinutes: number;
  walkMeters?: number;
  onViewDetail: () => void;
};

export function ParkingPreview({
  name,
  status,
  free,
  total,
  gateSummary,
  updatedLabel,
  isPrediction,
  buildingName,
  walkMinutes,
  walkMeters,
  onViewDetail,
}: ParkingPreviewProps) {
  return (
    <Card size="sm" className="w-64 border-0 shadow-lg">
      <CardContent className="flex flex-col gap-1.5 p-3 text-sm">
        <div className="flex flex-wrap items-center gap-1.5 font-semibold">
          <span className="mr-auto">{name}</span>
          <Badge className={PARKING_STATUS[status].badge}>
            {PARKING_STATUS[status].label}
          </Badge>
          {isPrediction && <PredictionBadge />}
        </div>
        <div className="text-xs text-muted-foreground">{updatedLabel}</div>
        <div>
          Còn <span className="font-medium">{free}</span> / {total} chỗ
        </div>
        <div>Cổng: {gateSummary}</div>
        {buildingName && (
          <WalkTimeLabel
            label={`Đi bộ đến ${buildingName}`}
            minutes={walkMinutes}
            meters={walkMeters}
          />
        )}
        <Button size="sm" className="mt-1 w-full" onClick={onViewDetail}>
          Xem chi tiết
          <ChevronRightIcon />
        </Button>
      </CardContent>
    </Card>
  );
}
