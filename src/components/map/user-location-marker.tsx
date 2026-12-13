// Chức năng 7 – Thời gian đi bộ: vị trí người dùng trên bản đồ (chấm xanh + vòng sai số theo mét).

"use client";

import L from "leaflet";
import { useMemo } from "react";
import { Circle, Marker, Tooltip } from "react-leaflet";

type UserLocationMarkerProps = {
  lat: number;
  lng: number;
  accuracy: number;
};

export function UserLocationMarker({
  lat,
  lng,
  accuracy,
}: UserLocationMarkerProps) {
  const dotIcon = useMemo(
    () =>
      L.divIcon({
        className: "bg-transparent border-0",
        iconSize: [20, 20],
        iconAnchor: [10, 10],
        html: `
          <div aria-label="Vị trí của bạn" class="flex size-5 items-center justify-center">
            <div class="size-4 rounded-full border-2 border-white bg-blue-600 shadow-md ring-4 ring-blue-500/25"></div>
          </div>
        `,
      }),
    [],
  );

  return (
    <>
      <Circle
        center={[lat, lng]}
        radius={Math.max(12, Math.min(120, accuracy))}
        pathOptions={{
          color: "#3b82f6",
          weight: 1,
          fillColor: "#3b82f6",
          fillOpacity: 0.14,
        }}
      />
      <Marker position={[lat, lng]} icon={dotIcon} zIndexOffset={500}>
        <Tooltip direction="top" offset={[0, -10]}>
          Vị trí đang đứng
        </Tooltip>
      </Marker>
    </>
  );
}
