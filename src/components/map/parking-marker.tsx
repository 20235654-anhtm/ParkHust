"use client";

// Chức năng 1 – Bản đồ tổng quan: huy hiệu nhà xe, nhìn là biết số chỗ trống theo màu và loại xe nhận.
// Nhìn xa: chữ P + ký hiệu. Nhìn gần hoặc đang chọn: hình xe, số chỗ, tên.

import { divIcon } from "leaflet";
import { useMemo } from "react";
import { Marker } from "react-leaflet";

import type { VehicleType } from "@/lib/contracts/campus";
import { MESSAGES, formatParkingName, type Locale } from "@/lib/i18n";
import {
  PARKING_STATUS,
  getCapacityStatus,
  getStatusLabel,
  type ParkingStatus,
} from "@/lib/status";
import { cn } from "@/lib/utils";

type ParkingMarkerProps = {
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  vehicleTypes: readonly VehicleType[];
  lat: number;
  lng: number;
  /** Bản đồ đang thu nhỏ: chỉ hiện huy hiệu gọn */
  compact: boolean;
  selected?: boolean;
  locale?: Locale;
  onClick: () => void;
};

// divIcon chỉ nhận chuỗi HTML nên không dùng được component của lucide-react; nét vẽ chép từ đó (ISC).
const VEHICLE_ICON_PATHS: Record<VehicleType, string> = {
  motorbike:
    '<path d="m18 14-1-3"/><path d="m3 9 6 2a2 2 0 0 1 2-2h2a2 2 0 0 1 1.99 1.81"/><path d="M8 17h3a1 1 0 0 0 1-1 6 6 0 0 1 6-6 1 1 0 0 0 1-1v-.75A5 5 0 0 0 17 5"/><circle cx="19" cy="17" r="3"/><circle cx="5" cy="17" r="3"/>',
  bicycle:
    '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
};

function vehicleIcon(type: VehicleType): string {
  return `<svg viewBox="0 0 24 24" class="size-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VEHICLE_ICON_PATHS[type]}</svg>`;
}

export function ParkingMarker({
  name,
  status,
  free,
  total,
  vehicleTypes,
  lat,
  lng,
  compact,
  selected = false,
  locale = "vi",
  onClick,
}: ParkingMarkerProps) {
  const capacityStatus = getCapacityStatus(free, total, status);
  const style = PARKING_STATUS[capacityStatus];
  const gateLabel = getStatusLabel(status, locale);
  const fullLabel = getStatusLabel("full", locale);
  const localizedName = formatParkingName(name, locale);
  const tMarker = MESSAGES[locale].marker;

  const icon = useMemo(() => {
    const badge = cn(
      "flex h-9 items-center justify-center gap-1 rounded-lg border-2 border-white px-2 text-base font-bold whitespace-nowrap shadow-md",
      style.bg,
      style.text,
      selected && "ring-2 ring-blue-600 ring-offset-2",
    );
    const count = capacityStatus === "full" ? fullLabel : String(free);
    const symbol = style.symbol ? `<span>${style.symbol}</span>` : "";

    const content =
      compact && !selected
        ? `<span class="${badge} min-w-9">P${symbol}</span><span class="rounded bg-white/90 px-1.5 py-0.5 text-center text-sm leading-tight font-semibold shadow-sm">${count}</span>`
        : `<span class="${badge}">${vehicleTypes.map(vehicleIcon).join("")}<span>${count}</span>${symbol}</span>` +
          `<span class="rounded bg-white/95 px-2 py-0.5 text-center text-base leading-tight font-bold shadow-sm">${name.replace(/^Nhà xe /, "")}</span>`;

    // Khung rộng theo nội dung; tâm huy hiệu nằm đúng tọa độ nhà xe
    return divIcon({
      className: "",
      iconSize: [0, 0],
      html: `<div class="absolute -top-4 left-0 flex w-max -translate-x-1/2 flex-col items-center gap-0.5 text-gray-900">${content}</div>`,
    });
  }, [style, capacityStatus, fullLabel, free, name, vehicleTypes, compact, selected]);

  const title =
    capacityStatus === "full"
      ? tMarker.hoverFull(localizedName)
      : tMarker.hoverInfo(localizedName, gateLabel, free);

  return (
    <Marker
      // Leaflet không tự đổi title, nên số chỗ hoặc ngôn ngữ đổi thì tạo lại huy hiệu
      key={`${title}-${capacityStatus}-${locale}`}
      position={[lat, lng]}
      icon={icon}
      title={title}
      zIndexOffset={selected ? 2000 : 1000}
      eventHandlers={{ click: onClick }}
    />
  );
}
