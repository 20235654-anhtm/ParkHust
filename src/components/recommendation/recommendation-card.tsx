// Chức năng 3 – Đề xuất theo tòa: card một nhà xe ("Đề xuất" hoặc "Dự phòng").
// Chạm card → mở chi tiết; nút hình mũi tên → chế độ chỉ đường.

import { DirectionsButton } from "@/components/directions/directions-button";
import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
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
  reportNote: string;
  /** null: không cần nhắc giờ có mặt */
  arriveBefore: string | null;
  /** Giờ "Có mặt trước" đã qua */
  isLate: boolean;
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
  reportNote,
  arriveBefore,
  isLate,
  onClick,
  onDirections,
}: RecommendationCardProps) {
  return (
    <Card
      size="sm"
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onClick();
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
        <div className="flex items-center gap-2 text-base font-medium">
          {name}
          {isPrediction && <PredictionBadge />}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <WalkTimeLabel minutes={walkMinutes} meters={walkMeters} />
          <span>
            Còn {free} / {total} chỗ
          </span>
        </div>
        {reportNote && <div className="text-muted-foreground">{reportNote}</div>}
        <div className="flex items-center justify-between">
          {isLate ? (
            <span className="font-semibold text-red-700">Đã sát giờ, nên đi ngay</span>
          ) : arriveBefore && (
            <span>
              Có mặt trước <span className="font-semibold">{arriveBefore}</span>
            </span>
          )}
          <DirectionsButton parkingName={name} onClick={onDirections} />
        </div>
      </CardContent>
    </Card>
  );
}
