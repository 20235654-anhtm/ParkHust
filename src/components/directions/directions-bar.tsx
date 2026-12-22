// Chức năng 6 – Chỉ đường: thanh nổi trên cùng (từ, đến, thời gian, quãng đường), thay TopBar.

import { ArrowRightIcon, ChevronLeftIcon, ClockIcon } from "lucide-react";

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MESSAGES, type Locale } from "@/lib/i18n";

type DirectionsBarProps = {
  from: string;
  parkingName: string;
  buildingName: string | null;
  totalMinutes: number;
  meters: number;
  /** Tổng đã gồm đoạn đi xe máy; false khi tuyến chỉ có đoạn đi bộ */
  includesRide: boolean;
  locale?: Locale;
  onBack: () => void;
};

export function DirectionsBar({
  from,
  parkingName,
  buildingName,
  totalMinutes,
  meters,
  includesRide,
  locale = "vi",
  onBack,
}: DirectionsBarProps) {
  const t = MESSAGES[locale].directions;
  const common = MESSAGES[locale].common;

  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="flex items-start gap-2 text-base">
        <Button variant="ghost" size="icon" aria-label={common.back} onClick={onBack}>
          <ChevronLeftIcon />
        </Button>
        <div className="flex flex-1 flex-col gap-0.5">
          <div>
            <span className="text-muted-foreground">{t.from}</span>{" "}
            <span className="font-medium">{from}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1 font-medium">
            <span className="font-normal text-muted-foreground">{t.to}</span>{" "}
            {parkingName}
            {buildingName && (
              <>
                <ArrowRightIcon className="size-4" />{" "}
                {t.buildingPrefix(buildingName)}
              </>
            )}
          </div>
          {includesRide ? (
            <span className="inline-flex items-center gap-1 font-medium">
              <ClockIcon className="size-4 shrink-0 text-muted-foreground" />
              {t.totalMinutes(totalMinutes)}
              <span className="font-normal text-muted-foreground">· {meters} m</span>
            </span>
          ) : (
            <WalkTimeLabel locale={locale} minutes={totalMinutes} meters={meters} />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
