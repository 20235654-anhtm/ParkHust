// Chức năng 3 – Đề xuất theo tòa: đánh dấu tòa học trên bản đồ OpenStreetMap, tòa đã chọn được tô nổi bật.

"use client";

import L from "leaflet";
import { useMemo } from "react";
import { Marker } from "react-leaflet";

type BuildingMarkerProps = {
  name: string;
  lat: number;
  lng: number;
  selected?: boolean;
  onClick?: () => void;
};

export function BuildingMarker({
  name,
  lat,
  lng,
  selected = false,
  onClick,
}: BuildingMarkerProps) {
  const icon = useMemo(() => {
    const toneClass = selected
      ? "border-blue-700 bg-blue-600 text-white shadow-md scale-110"
      : "border-slate-500 bg-white/95 text-slate-700 shadow-sm";

    return L.divIcon({
      className: "bg-transparent border-0",
      iconSize: [64, 32],
      iconAnchor: [32, 16],
      html: `
        <div class="flex items-center justify-center">
          <span class="inline-flex min-h-7 min-w-8 items-center justify-center rounded-full border-2 px-2 text-xs font-semibold whitespace-nowrap transition-transform ${toneClass}">
            #${name}
          </span>
        </div>
      `,
    });
  }, [name, selected]);

  return (
    <Marker
      position={[lat, lng]}
      icon={icon}
      zIndexOffset={selected ? 350 : 50}
      eventHandlers={
        onClick
          ? {
              click: () => onClick(),
            }
          : undefined
      }
    />
  );
}
