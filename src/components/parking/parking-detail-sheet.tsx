// Chức năng 2, 4, 5 – Chi tiết nhà xe: chỗ trống, lưu lượng xe vào 2 phút gần nhất, tình hình hàng chờ 5 phút gần nhất.
// Điện thoại: thẻ dưới đáy; máy tính (≥1024px): nội dung panel trái, có nút quay lại.

import {
  ArrowDownToLineIcon,
  ChevronLeftIcon,
  NavigationIcon,
  XIcon,
} from "lucide-react";

import { CapacityBar } from "@/components/parking/capacity-bar";
import { ParkingInfoList } from "@/components/parking/parking-info-list";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { MESSAGES, type Locale } from "@/lib/i18n";
import { getStatusLabel, PARKING_STATUS, type ParkingStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { ParkingQueueSummaryDto, QueueLevel } from "@/types/parking";

type ParkingDetailSheetProps = {
  parking: {
    name: string;
    status: ParkingStatus;
    free: number;
    total: number;
    inflowLast2Min: number;
    capacityUpdatedLabel: string;
    queue: ParkingQueueSummaryDto;
    price: string;
    hours: string;
    vehicles: string;
    walk: { minutes: number; meters: number };
  };
  buildingName: string | null;
  locale?: Locale;
  onClose: () => void;
  onDirections: () => void;
};

const QUEUE_LEVELS: readonly QueueLevel[] = ["available", "busy-soon", "jammed"];

export function ParkingDetailSheet({
  parking,
  buildingName,
  locale = "vi",
  onClose,
  onDirections,
}: ParkingDetailSheetProps) {
  const { queue } = parking;
  const occupied = Math.max(0, parking.total - parking.free);
  const t = MESSAGES[locale].detail;
  const common = MESSAGES[locale].common;

  return (
    <section className="flex h-[85dvh] flex-col rounded-t-2xl bg-background shadow-[0_-4px_16px_rgba(0,0,0,0.12)] lg:h-full lg:rounded-none lg:shadow-none">
      <div className="mx-auto mt-2 h-1.5 w-12 shrink-0 rounded-full bg-muted lg:hidden" />

      <header className="flex items-center gap-2 border-b px-4 py-3">
        <Button
          variant="ghost"
          size="icon"
          aria-label={common.back}
          className="hidden lg:inline-flex"
          onClick={onClose}
        >
          <ChevronLeftIcon />
        </Button>
        <h2 className="flex-1 text-xl font-bold">{parking.name}</h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label={common.close}
          className="lg:hidden"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold">{t.capacityTitle}</h3>
            <span className="text-sm font-medium text-muted-foreground">
              {parking.capacityUpdatedLabel}
            </span>
          </div>
          <div className="text-sm font-semibold tabular-nums text-blue-700">
            {t.parked(occupied)}
          </div>
          <CapacityBar
            free={parking.free}
            total={parking.total}
            status={parking.status}
          />
        </div>

        <Separator />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold">{t.inflowTitle}</h3>
            <span className="text-sm font-medium text-muted-foreground">
              {t.inflowWindow}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3.5 py-3">
            <div className="flex items-center gap-2 text-base font-medium text-muted-foreground">
              <ArrowDownToLineIcon
                className="size-4.5 shrink-0 text-blue-600"
                aria-hidden="true"
              />
              <span>{t.swipeInLabel}</span>
            </div>
            <span className="text-lg font-bold text-foreground tabular-nums">
              {t.inflowValue(parking.inflowLast2Min)}
            </span>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-foreground">
              {t.queueTitle}
            </h3>
            <Badge
              className={cn(
                "h-8 px-3 text-base font-bold shadow-xs",
                PARKING_STATUS[queue.status].bg,
                PARKING_STATUS[queue.status].text,
              )}
            >
              {getStatusLabel(queue.status, locale)}
            </Badge>
            {queue.isPrediction && (
              <PredictionBadge
                locale={locale}
                className="h-8 border-gray-400 px-3 text-sm font-semibold text-foreground"
              />
            )}
          </div>

          {queue.latestReport && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 px-3.5 py-2.5 text-sm">
              <span className="font-medium text-muted-foreground">
                {t.latestReport}
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <Badge
                  className={cn(
                    "px-2 py-0.5 text-sm font-bold",
                    PARKING_STATUS[queue.latestReport.status].badge,
                  )}
                >
                  {getStatusLabel(queue.latestReport.status, locale)}
                </Badge>
                <span>· {queue.latestReport.timeLabel}</span>
              </span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted-foreground">
              {t.reportsIn5Min}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {QUEUE_LEVELS.map((level) => (
                <div
                  key={level}
                  className={cn(
                    "flex flex-col items-center rounded-xl border px-2 py-2.5 text-center",
                    PARKING_STATUS[level].badge,
                  )}
                >
                  <span className="text-sm font-bold">
                    {getStatusLabel(level, locale)}
                  </span>
                  <span className="text-xl font-bold tabular-nums">
                    {queue.counts[level]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Separator />

        <ParkingInfoList
          price={parking.price}
          hours={parking.hours}
          vehicles={parking.vehicles}
          buildingName={buildingName}
          walk={parking.walk}
          locale={locale}
        />
      </div>

      <div className="shrink-0 border-t bg-background p-4">
        <Button
          size="lg"
          className="h-12 w-full rounded-xl bg-blue-600 text-base font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700"
          onClick={onDirections}
        >
          <NavigationIcon className="size-5" aria-hidden="true" />
          {buildingName
            ? t.directionsToBuilding(buildingName)
            : t.directionsDefault}
        </Button>
      </div>
    </section>
  );
}
