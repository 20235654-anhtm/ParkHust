// Chức năng 1, 6, 7 – Điều khiển khung nhìn bản đồ Leaflet (bay tới nhà xe/vị trí, căn khung lộ trình, bắt sự kiện chạm nền).

"use client";

import L from "leaflet";
import { useEffect } from "react";
import { useMap, useMapEvents } from "react-leaflet";

import type { Coordinates } from "@/types/parking";

type MapViewportControllerProps = {
  focusPoint: (Coordinates & { nonce: number; zoom?: number }) | null;
  fitPoints: Coordinates[] | null;
  onMapClick: (coord: Coordinates) => void;
};

export function MapViewportController({
  focusPoint,
  fitPoints,
  onMapClick,
}: MapViewportControllerProps) {
  const map = useMap();

  useMapEvents({
    click(e) {
      onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });

  useEffect(() => {
    if (!focusPoint) return;
    map.flyTo([focusPoint.lat, focusPoint.lng], focusPoint.zoom ?? 17, {
      duration: 0.6,
    });
  }, [focusPoint, map]);

  useEffect(() => {
    if (!fitPoints || fitPoints.length < 2) return;
    const bounds = L.latLngBounds(
      fitPoints.map((p) => [p.lat, p.lng] as [number, number]),
    );
    map.fitBounds(bounds, {
      paddingTopLeft: [40, 120],
      paddingBottomRight: [40, 180],
      maxZoom: 18,
    });
  }, [fitPoints, map]);

  return null;
}
