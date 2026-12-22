// Chức năng 2 – Chi tiết nhà xe: nội dung popup khi chạm huy hiệu. Khung co giãn theo nội dung,
// vị trí và việc né mép màn hình do Popup của Leaflet lo (map-canvas.tsx).

import { ChevronRightIcon } from "lucide-react";

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MESSAGES, type Locale } from "@/lib/i18n";
import { getStatusLabel, PARKING_STATUS, type ParkingStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

type ParkingPreviewProps = {
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  reportNote: string;
  isPrediction: boolean;
  buildingName: string | null;
  walkMinutes: number;
  locale?: Locale;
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
  locale = "vi",
  onViewDetail,
}: ParkingPreviewProps) {
  const occupied = Math.max(0, total - free);
  const t = MESSAGES[locale].preview;

  return (
    <Card size="sm" className="ring-0">
      <CardContent className="flex flex-col gap-2 text-base">
        <div className="flex items-center gap-2 text-base font-bold">
          {name}
          <Badge className={cn("h-6 px-2.5 text-sm font-semibold", PARKING_STATUS[status].badge)}>
            {getStatusLabel(status, locale)}
          </Badge>
          {isPrediction && <PredictionBadge locale={locale} className="text-sm" />}
        </div>
        <div className="tabular-nums">
          {t.parkedPrefix}{" "}
          <span className="font-semibold text-blue-700">{occupied}</span>{" "}
          {t.vehicleUnit} · {t.freePrefix}{" "}
          <span className="font-semibold">{free}</span> / {total}{" "}
          {t.freeSuffix}
        </div>
        {reportNote && <div className="text-sm text-muted-foreground">{reportNote}</div>}
        {buildingName && (
          <WalkTimeLabel
            locale={locale}
            label={t.walkTo(buildingName)}
            minutes={walkMinutes}
          />
        )}
        <Button size="default" className="mt-1 text-base font-semibold" onClick={onViewDetail}>
          {t.viewDetail}
          <ChevronRightIcon />
        </Button>
      </CardContent>
    </Card>
  );
}
