// Chức năng 2 – Chi tiết nhà xe: danh sách thông tin (giá vé, giờ mở cửa, loại xe, đi bộ).

import {
  BikeIcon,
  ClockIcon,
  FootprintsIcon,
  TicketIcon,
} from "lucide-react";

import { MESSAGES, type Locale } from "@/lib/i18n";

type ParkingInfoListProps = {
  price: string;
  hours: string;
  vehicles: string;
  buildingName: string | null;
  walk: { minutes: number; meters: number };
  locale?: Locale;
};

export function ParkingInfoList({
  price,
  hours,
  vehicles,
  buildingName,
  walk,
  locale = "vi",
}: ParkingInfoListProps) {
  const t = MESSAGES[locale].detail;
  const rows = [
    {
      label: t.price,
      value: price,
      icon: TicketIcon,
      iconClass: "text-amber-600",
    },
    {
      label: t.hours,
      value: hours,
      icon: ClockIcon,
      iconClass: "text-blue-600",
    },
    {
      label: t.vehicles,
      value: vehicles,
      icon: BikeIcon,
      iconClass: "text-emerald-600",
    },
  ];

  return (
    <dl className="divide-y rounded-xl border bg-muted/20 text-base">
      {rows.map((row) => {
        const Icon = row.icon;
        return (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
          >
            <dt className="flex shrink-0 items-center gap-2 font-medium text-muted-foreground">
              <Icon className={`size-4.5 shrink-0 ${row.iconClass}`} aria-hidden="true" />
              <span>{row.label}</span>
            </dt>
            <dd className="text-right font-semibold text-foreground">
              {row.value}
            </dd>
          </div>
        );
      })}
      {buildingName && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
          <dt className="flex shrink-0 items-center gap-2 font-medium text-muted-foreground">
            <FootprintsIcon
              className="size-4.5 shrink-0 text-indigo-600"
              aria-hidden="true"
            />
            <span>{t.walkTo(buildingName)}</span>
          </dt>
          <dd className="text-right font-semibold text-foreground tabular-nums">
            {t.walkValue(walk.minutes, walk.meters)}
          </dd>
        </div>
      )}
    </dl>
  );
}
