"use client";

// Chức năng 7 – Thời gian đi bộ: vị trí người dùng (chấm xanh + vòng sai số, có thể kéo để chỉnh lại).

import { divIcon } from "leaflet";
import { Circle, Marker } from "react-leaflet";

type UserLocationMarkerProps = {
  lat: number;
  lng: number;
  /** Bán kính vòng sai số, mét */
  accuracy: number;
  title?: string;
  onDragEnd?: (lat: number, lng: number) => void;
};

const USER_DOT_ICON = divIcon({
  className: "",
  html: '<span class="block size-4 cursor-grab rounded-full border-2 border-white bg-blue-600 shadow-md active:cursor-grabbing"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

export function UserLocationMarker({
  lat,
  lng,
  accuracy,
  title,
  onDragEnd,
}: UserLocationMarkerProps) {
  return (
    <>
      <Circle
        center={[lat, lng]}
        radius={accuracy}
        pathOptions={{ stroke: false, fillColor: "#3b82f6", fillOpacity: 0.2 }}
      />
      <Marker
        position={[lat, lng]}
        icon={USER_DOT_ICON}
        draggable={Boolean(onDragEnd)}
        zIndexOffset={1000}
        title={title}
        eventHandlers={
          onDragEnd
            ? {
                dragend: (e) => {
                  const pos = e.target.getLatLng();
                  onDragEnd(pos.lat, pos.lng);
                },
              }
            : undefined
        }
      />
    </>
  );
}
