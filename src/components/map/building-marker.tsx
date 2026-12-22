"use client";

// Chức năng 3 – Đề xuất theo tòa: ghim xanh cho tòa đang chọn (kèm tô hình tòa nhà), nhãn sao cho tòa đã lưu,
// nhãn chữ nhỏ cho tòa khác. Chạm vào nhãn để chọn tòa đó.

import { divIcon } from "leaflet";
import { useMemo } from "react";
import { Marker, Polygon } from "react-leaflet";

import type { BuildingLabelKind, PinSide } from "@/lib/building-labels";
import { MESSAGES, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type BuildingMarkerProps = {
  name: string;
  lat: number;
  lng: number;
  kind: BuildingLabelKind;
  /** Phía đặt tên so với mũi ghim */
  side: PinSide;
  /** Độ dài mũi ghim, px */
  tip: number;
  offsetX: number;
  offsetY: number;
  /** Đường viền tòa nhà, chỉ vẽ khi đang chọn */
  outline?: [number, number][];
  locale?: Locale;
  onClick: () => void;
};

const PIN_LAYOUT: Record<PinSide, { box: string; tip: string }> = {
  up: {
    box: "bottom-0 left-0 -translate-x-1/2 flex-col",
    tip: "w-3 [clip-path:polygon(0_0,100%_0,50%_100%)]",
  },
  down: {
    box: "top-0 left-0 -translate-x-1/2 flex-col-reverse",
    tip: "w-3 [clip-path:polygon(50%_0,100%_100%,0_100%)]",
  },
  left: {
    box: "right-0 top-0 -translate-y-1/2 flex-row",
    tip: "h-3 [clip-path:polygon(0_0,100%_50%,0_100%)]",
  },
  right: {
    box: "left-0 top-0 -translate-y-1/2 flex-row-reverse",
    tip: "h-3 [clip-path:polygon(100%_0,100%_100%,0_50%)]",
  },
};

export function BuildingMarker({
  name,
  lat,
  lng,
  kind,
  side,
  tip,
  offsetX,
  offsetY,
  outline,
  locale = "vi",
  onClick,
}: BuildingMarkerProps) {
  const selected = kind === "selected";
  const tMarker = MESSAGES[locale].marker;

  const icon = useMemo(() => {
    const pin = PIN_LAYOUT[side];
    const tipSize = side === "up" || side === "down" ? "height" : "width";
    const html = selected
      ? `<div class="${cn("pointer-events-none absolute flex w-max items-center drop-shadow-md", pin.box)}"><span class="pointer-events-auto flex h-8 items-center rounded-full bg-blue-600 px-3 text-base font-bold text-white">${name}</span><span class="${cn("bg-blue-600", pin.tip)}" style="${tipSize}:${tip}px"></span></div>`
      : // Phần đệm quanh nhãn để ngón tay dễ chạm trúng
        `<div class="absolute w-max -translate-1/2 p-1.5" style="left:${offsetX}px;top:${offsetY}px"><span class="${cn(
          "block rounded px-1.5 py-0.5 text-sm leading-tight font-semibold whitespace-nowrap",
          kind === "saved"
            ? "bg-white text-gray-900 shadow ring-1 ring-blue-600"
            : "bg-white/85 text-gray-700",
        )}">${kind === "saved" ? '<span class="text-yellow-500">★</span> ' : ""}${name}</span></div>`;
    return divIcon({ className: "", iconSize: [0, 0], html });
  }, [selected, side, tip, name, kind, offsetX, offsetY]);

  return (
    <>
      {selected && outline && (
        <Polygon
          positions={outline}
          interactive={false}
          pathOptions={{ color: "#2563eb", weight: 2, fillColor: "#2563eb", fillOpacity: 0.25 }}
        />
      )}
      <Marker
        key={`${name}-${locale}-${selected ? 1 : 0}`}
        position={[lat, lng]}
        icon={icon}
        title={selected ? tMarker.selectedBuilding(name) : tMarker.selectBuilding(name)}
        zIndexOffset={selected ? 3000 : 0}
        eventHandlers={{ click: onClick }}
      />
    </>
  );
}
