// Chức năng 1, 6, 7 – Điều khiển khung nhìn bản đồ Leaflet (bay tới điểm chọn, tự trượt theo người dùng khi di chuyển, căn khung lộ trình).

"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { useMap, useMapEvents } from "react-leaflet";

import type { Coordinates } from "@/types/parking";

type MapViewportControllerProps = {
  focusPoint: (Coordinates & { nonce: number; zoom?: number }) | null;
  /** Vị trí người dùng cần trượt bản đồ bám theo khi đang di chuyển */
  followLocation: Coordinates | null;
  /** Khóa nhận diện phiên chỉ đường (chỉ fitBounds 1 lần khi bắt đầu lộ trình mới để không giật zoom khi đi bộ) */
  routeFitKey: string | null;
  fitPoints: Coordinates[] | null;
  onMapClick: (coord: Coordinates) => void;
  /** Báo lên khi người dùng tự dùng tay kéo bản đồ để tạm dừng khóa tâm camera */
  onUserDragMap: () => void;
};

export function MapViewportController({
  focusPoint,
  followLocation,
  routeFitKey,
  fitPoints,
  onMapClick,
  onUserDragMap,
}: MapViewportControllerProps) {
  const map = useMap();
  const lastFittedKeyRef = useRef<string | null>(null);

  useMapEvents({
    click(e) {
      onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
    dragstart() {
      onUserDragMap();
    },
  });

  useEffect(() => {
    if (!focusPoint) return;
    map.flyTo([focusPoint.lat, focusPoint.lng], focusPoint.zoom ?? 17, {
      duration: 0.6,
    });
  }, [focusPoint, map]);

  // Tự động trượt tâm bản đồ mượt theo bước di chuyển của người dùng (giữ nguyên mức zoom hiện tại)
  useEffect(() => {
    if (!followLocation) return;
    map.panTo([followLocation.lat, followLocation.lng], {
      animate: true,
      duration: 0.5,
    });
  }, [followLocation, map]);

  useEffect(() => {
    if (!routeFitKey) {
      lastFittedKeyRef.current = null;
      return;
    }
    if (!fitPoints || fitPoints.length < 2) return;
    if (lastFittedKeyRef.current === routeFitKey) return;

    lastFittedKeyRef.current = routeFitKey;
    const bounds = L.latLngBounds(
      fitPoints.map((p) => [p.lat, p.lng] as [number, number]),
    );
    map.fitBounds(bounds, {
      paddingTopLeft: [36, 120],
      paddingBottomRight: [36, 200],
      maxZoom: 18,
    });
  }, [fitPoints, map, routeFitKey]);

  return null;
}
