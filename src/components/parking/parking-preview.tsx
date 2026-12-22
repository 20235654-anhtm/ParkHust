// Chức năng 2 – Chi tiết nhà xe: nội dung popup khi chạm huy hiệu. Khung co giãn theo nội dung,
// vị trí và việc né mép màn hình do Popup của Leaflet lo (map-canvas.tsx).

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
  reportNote: string;
  isPrediction: boolean;
  buildingName: string | null;
  walkMinutes: number;
  onViewDetail: () => void;
};

export function ParkingPreview({
  name,
  status,
  free,
  total,
  reportNote,
  isPrediction,
  buildingName,
  walkMinutes,
  onViewDetail,
}: ParkingPreviewProps) {
  const occupied = Math.max(0, total - free);

  return (
    <Card size="sm" className="ring-0">
      <CardContent className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 font-medium">
          {name}
          <Badge className={PARKING_STATUS[status].badge}>
            {PARKING_STATUS[status].label}
          </Badge>
          {isPrediction && <PredictionBadge />}
        </div>
        <div className="tabular-nums">
          Đang gửi: <span className="font-semibold text-blue-700">{occupied}</span> xe · Còn {free} / {total} chỗ
        </div>
        {reportNote && <div className="text-muted-foreground">{reportNote}</div>}
        {buildingName && (
          <WalkTimeLabel label={`Đi bộ đến ${buildingName}`} minutes={walkMinutes} />
        )}
        <Button size="sm" className="mt-1" onClick={onViewDetail}>
          Xem chi tiết
          <ChevronRightIcon />
        </Button>
      </CardContent>
    </Card>
  );
}
