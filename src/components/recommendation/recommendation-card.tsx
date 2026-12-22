// Chức năng 3 – Đề xuất theo tòa: một dòng nhà xe trong danh sách xếp theo độ phù hợp.
// Chạm dòng → mở chi tiết; nút hình mũi tên → chế độ chỉ đường.

import { DirectionsButton } from "@/components/directions/directions-button";
import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MESSAGES, type Locale } from "@/lib/i18n";
import { getStatusLabel, PARKING_STATUS, type ParkingStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

type RecommendationCardProps = {
  /** 1 là phù hợp nhất; null khi nhà xe hết chỗ */
  rank: number | null;
  name: string;
  status: ParkingStatus;
  isPrediction: boolean;
  walkMinutes: number;
  free: number;
  total: number;
  reportNote: string;
  locale?: Locale;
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
  total,
  reportNote,
  locale = "vi",
  onClick,
  onDirections,
}: RecommendationCardProps) {
  const isBest = rank === 1;
  const isFull = rank === null;
  const occupied = Math.max(0, total - free);
  const t = MESSAGES[locale].recommendation;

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
      <CardContent className="flex gap-2.5">
        <span
          className={cn(
            "w-5 shrink-0 text-lg font-bold",
            isBest && "text-blue-700",
          )}
        >
          {rank ?? "–"}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {isBest && (
            <span className="text-sm leading-6 font-bold text-blue-700 uppercase">
              {t.bestMatch}
            </span>
          )}
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold">{name}</span>
            {isPrediction && <PredictionBadge locale={locale} className="text-sm" />}
            <Badge
              className={cn(
                "ml-auto h-7 px-2.5 text-sm font-semibold",
                PARKING_STATUS[status].badge,
              )}
            >
              {getStatusLabel(status, locale)}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-1 text-base">
              <span className="flex flex-wrap items-center gap-x-1 tabular-nums">
                <WalkTimeLabel locale={locale} minutes={walkMinutes} />
                {!isFull && (
                  <span>
                    {t.parkedLabel(occupied)} {t.freeSpotsLabel(free)}
                  </span>
                )}
              </span>
              {reportNote && <span className="text-sm text-muted-foreground">{reportNote}</span>}
            </div>
            {!isFull && (
              <DirectionsButton
                parkingName={name}
                locale={locale}
                onClick={onDirections}
              />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
