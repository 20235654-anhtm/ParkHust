// Chức năng 3 – Đề xuất theo tòa: card một nhà xe ("Đề xuất" hoặc "Dự phòng").
// Chạm card → mở chi tiết; nút "Chỉ đường" → chế độ chỉ đường.

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

type RecommendationCardProps = {
  kind: string;
  isPrimary: boolean;
  name: string;
  status: ParkingStatus;
  isPrediction: boolean;
  walkMinutes: number;
  walkMeters?: number;
  free: number;
  total: number;
  gateSummary: string;
  arriveBefore: string;
  onClick: () => void;
  onDirections: () => void;
};

export function RecommendationCard({
  kind,
  isPrimary,
  name,
  status,
  isPrediction,
  walkMinutes,
  walkMeters,
  free,
  total,
  gateSummary,
  arriveBefore,
  onClick,
  onDirections,
}: RecommendationCardProps) {
  const occupied = Math.max(0, total - free);

  return (
    <Card
      size="sm"
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter") onClick();
      }}
      className={cn("shrink-0 cursor-pointer", isPrimary && "ring-2 ring-blue-600")}
    >
      <CardContent className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-xs font-semibold uppercase",
              isPrimary ? "text-blue-700" : "text-muted-foreground",
            )}
          >
            {kind}
          </span>
          <Badge className={cn("ml-auto", PARKING_STATUS[status].badge)}>
            {PARKING_STATUS[status].label}
          </Badge>
        </div>
        <div className="text-base font-medium">{name}</div>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <WalkTimeLabel minutes={walkMinutes} meters={walkMeters} />
          <span className="tabular-nums">
            Đang gửi {occupied} · Còn {free} / {total} chỗ
          </span>
        </div>
        <div className="flex items-center gap-2">
          Cổng: {gateSummary}
          {isPrediction && <PredictionBadge />}
        </div>
        <div className="flex items-center justify-between">
          <span>
            Có mặt trước <span className="font-semibold">{arriveBefore}</span>
          </span>
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onDirections();
            }}
          >
            Chỉ đường
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
