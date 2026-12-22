// Chức năng 3 – Đề xuất theo tòa: một dòng nhà xe trong danh sách xếp theo độ phù hợp.
// Chạm dòng → mở chi tiết; nút hình mũi tên → chế độ chỉ đường.

import { DirectionsButton } from "@/components/directions/directions-button";
import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

type RecommendationCardProps = {
  /** 1 là phù hợp nhất; null khi nhà xe hết chỗ */
  rank: number | null;
  name: string;
  status: ParkingStatus;
  isPrediction: boolean;
  walkMinutes: number;
  free: number;
  reportNote: string;
  /** null: không cần nhắc giờ có mặt */
  arriveBefore: string | null;
  /** Giờ "Có mặt trước" đã qua */
  isLate: boolean;
  onClick: () => void;
  onDirections: () => void;
};

export function RecommendationCard({
  rank,
  name,
  status,
  isPrediction,
  walkMinutes,
  free,
  reportNote,
  arriveBefore,
  isLate,
  onClick,
  onDirections,
}: RecommendationCardProps) {
  const isBest = rank === 1;
  const isFull = rank === null;

  return (
    <Card
      size="sm"
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onClick();
      }}
      className={cn(
        "shrink-0 cursor-pointer",
        isBest && "ring-2 ring-blue-600",
        isFull && "bg-muted text-muted-foreground",
      )}
    >
      <CardContent className="flex gap-2">
        <span
          className={cn(
            "w-4 shrink-0 text-base font-semibold",
            isBest && "text-blue-700",
          )}
        >
          {rank ?? "–"}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {isBest && (
            <span className="text-xs leading-6 font-semibold text-blue-700 uppercase">
              Phù hợp nhất
            </span>
          )}
          <div className="flex items-center gap-2">
            <span className="text-base font-medium">{name}</span>
            {isPrediction && <PredictionBadge />}
            <Badge className={cn("ml-auto", PARKING_STATUS[status].badge)}>
              {PARKING_STATUS[status].label}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-x-1">
                <WalkTimeLabel minutes={walkMinutes} />
                {!isFull && <span>· Còn {free} chỗ</span>}
              </span>
              {reportNote && <span className="text-muted-foreground">{reportNote}</span>}
              {isLate ? (
                <span className="font-semibold text-red-700">Đã sát giờ, nên đi ngay</span>
              ) : (
                isBest &&
                arriveBefore && (
                  <span>
                    Có mặt trước <span className="font-semibold">{arriveBefore}</span>
                  </span>
                )
              )}
            </div>
            {!isFull && <DirectionsButton parkingName={name} onClick={onDirections} />}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
