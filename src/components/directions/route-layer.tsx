// Chức năng 6 – Chỉ đường: lớp vẽ lộ trình trên bản đồ Leaflet (đoạn tới nhà xe + đoạn đi bộ tới tòa học).

"use client";

import { Polyline } from "react-leaflet";

import type { Coordinates } from "@/types/parking";

type RouteLayerProps = {
  toParkingPath: Coordinates[];
  toBuildingPath: Coordinates[];
};

export function RouteLayer({ toParkingPath, toBuildingPath }: RouteLayerProps) {
  return (
    <>
      {toParkingPath.length >= 2 && (
        <Polyline
          positions={toParkingPath.map((p) => [p.lat, p.lng] as [number, number])}
          pathOptions={{
            color: "#0284c7",
            weight: 5,
            opacity: 0.85,
            dashArray: "8 8",
          }}
        />
      )}
      {toBuildingPath.length >= 2 && (
        <Polyline
          positions={toBuildingPath.map((p) => [p.lat, p.lng] as [number, number])}
          pathOptions={{
            color: "#2563eb",
            weight: 6,
            opacity: 0.95,
          }}
        />
      )}
    </>
  );
}
