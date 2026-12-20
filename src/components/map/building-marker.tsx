"use client";

// Chức năng 3 – Đề xuất theo tòa: chấm tròn cho mỗi tòa học, tòa đã chọn được tô nổi bật và luôn hiện tên.

import { CircleMarker, Tooltip } from "react-leaflet";

type BuildingMarkerProps = {
  name: string;
  lat: number;
  lng: number;
  selected?: boolean;
};

export function BuildingMarker({
  name,
  lat,
  lng,
  selected = false,
}: BuildingMarkerProps) {
  return (
    <CircleMarker
      center={[lat, lng]}
      radius={selected ? 9 : 4}
      pathOptions={{
        color: selected ? "#ffffff" : "#64748b",
        weight: 2,
        fillColor: selected ? "#2563eb" : "#ffffff",
        fillOpacity: 1,
      }}
    >
      <Tooltip permanent={selected} direction="bottom" offset={[0, 6]}>
        <b>{name}</b>
      </Tooltip>
    </CircleMarker>
  );
}
