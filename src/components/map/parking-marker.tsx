"use client";

// Chức năng 1 – Bản đồ tổng quan: huy hiệu nhà xe (chữ P + số chỗ trống, màu theo tình trạng).
// Viền nét đứt khi số liệu là dự đoán (chức năng 5).

import { divIcon } from "leaflet";
import { useMemo } from "react";
import { Marker } from "react-leaflet";

import { cn } from "@/lib/utils";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type ParkingMarkerProps = {
  name: string;
  status: ParkingStatus;
  free: number;
  isPrediction: boolean;
  lat: number;
  lng: number;
  selected?: boolean;
  onClick: () => void;
};

export function ParkingMarker({
  name,
  status,
  free,
  isPrediction,
  lat,
  lng,
  selected = false,
  onClick,
}: ParkingMarkerProps) {
  const style = PARKING_STATUS[status];

  const icon = useMemo(() => {
    const badge = cn(
      "flex size-9 items-center justify-center rounded-lg border-2 text-lg font-bold text-white shadow",
      style.bg,
      isPrediction ? "border-dashed border-gray-800" : "border-white",
      selected && "ring-2 ring-blue-600 ring-offset-2",
    );
    return divIcon({
      className: "",
      iconSize: [40, 54],
      iconAnchor: [20, 18],
      html: `<div class="flex flex-col items-center"><span class="${badge}">P</span><span class="mt-0.5 rounded bg-white px-1 text-xs font-semibold shadow-sm">${free}</span></div>`,
    });
  }, [style.bg, isPrediction, selected, free]);

  return (
    <Marker
      position={[lat, lng]}
      icon={icon}
      title={`${name}: ${style.label}, còn ${free} chỗ`}
      zIndexOffset={1000}
      eventHandlers={{ click: onClick }}
    />
  );
}
