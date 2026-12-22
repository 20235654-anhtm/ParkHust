// Chức năng 1 – Bản đồ tổng quan: nút chú thích, bấm mới mở bảng 4 màu tình trạng và các ký hiệu.

import { BikeIcon, InfoIcon, MotorbikeIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { MESSAGES, type Locale } from "@/lib/i18n";
import { PARKING_STATUS, STATUS_ORDER, getStatusLabel } from "@/lib/status";
import { cn } from "@/lib/utils";

type MapLegendProps = {
  locale?: Locale;
};

export function MapLegend({ locale = "vi" }: MapLegendProps) {
  const t = MESSAGES[locale].legend;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="secondary"
            size="sm"
            className="h-9 px-3 text-sm font-semibold shadow"
          />
        }
      >
        <InfoIcon />
        {t.button}
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-64">
        <ul className="flex flex-col gap-2">
          {STATUS_ORDER.map((status) => (
            <li key={status} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-8 items-center justify-center rounded text-sm font-bold",
                  PARKING_STATUS[status].bg,
                  PARKING_STATUS[status].text,
                )}
              >
                {PARKING_STATUS[status].symbol}
              </span>
              <Badge
                className={cn(
                  "h-6 px-2.5 text-sm font-semibold",
                  PARKING_STATUS[status].badge,
                )}
              >
                {getStatusLabel(status, locale)}
              </Badge>
            </li>
          ))}
          <li className="text-sm text-muted-foreground">{t.freeNumberHint}</li>
          <li className="flex items-center gap-2 text-sm text-muted-foreground">
            <MotorbikeIcon className="size-4.5" /> {t.motorbike}
            <BikeIcon className="ml-1 size-4.5" /> {t.bicycle}
          </li>
          <li className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="rounded-full bg-blue-600 px-2 font-bold text-white">D8</span>
            {t.selectedBuilding}
          </li>
          <li className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="rounded bg-white px-1.5 font-semibold text-gray-900 ring-1 ring-blue-600">
              <span className="text-yellow-500">★</span> C7
            </span>
            {t.savedBuilding}
          </li>
          {/* Giấy phép OpenStreetMap yêu cầu ghi nguồn; trên điện thoại sheet che mất dòng của Leaflet */}
          <li className="text-sm text-muted-foreground">
            {t.mapAttribution}{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              OpenStreetMap
            </a>
          </li>
        </ul>
      </PopoverContent>
    </Popover>
  );
}
