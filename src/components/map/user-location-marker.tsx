"use client";

// Chức năng 7 – Thời gian đi bộ: vị trí người dùng (chấm xanh + vòng sai số).

import { Circle, CircleMarker } from "react-leaflet";

type UserLocationMarkerProps = {
  lat: number;
  lng: number;
  /** Bán kính vòng sai số, mét */
  accuracy: number;
};

export function UserLocationMarker({ lat, lng, accuracy }: UserLocationMarkerProps) {
  return (
    <>
      <Circle
        center={[lat, lng]}
        radius={accuracy}
        pathOptions={{ stroke: false, fillColor: "#3b82f6", fillOpacity: 0.2 }}
      />
      <CircleMarker
        center={[lat, lng]}
        radius={7}
        pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#2563eb", fillOpacity: 1 }}
      />
    </>
  );
}
