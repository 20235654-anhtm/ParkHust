// Chức năng 1 & 5 – Bản đồ tổng quan: huy hiệu nhà xe trên Leaflet (chữ P + số chỗ trống, viền nét đứt khi dự đoán).

"use client";

import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { Marker, Popup } from "react-leaflet";

import { ParkingPreview } from "@/components/parking/parking-preview";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type ParkingMarkerProps = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  status: ParkingStatus;
  free: number;
  total: number;
  gateSummary: string;
  updatedLabel: string;
  isPrediction: boolean;
  buildingName: string | null;
  walkMinutes: number;
  walkMeters: number;
  selected?: boolean;
  previewOpen?: boolean;
  onClick: () => void;
  onClosePreview: () => void;
  onViewDetail: () => void;
};

export function ParkingMarker({
  name,
  lat,
  lng,
  status,
  free,
  total,
  gateSummary,
  updatedLabel,
  isPrediction,
  buildingName,
  walkMinutes,
  walkMeters,
  selected = false,
  previewOpen = false,
  onClick,
  onClosePreview,
  onViewDetail,
}: ParkingMarkerProps) {
  const markerRef = useRef<L.Marker | null>(null);
  const style = PARKING_STATUS[status];

  const icon = useMemo(() => {
    const borderClass = isPrediction
      ? "border-dashed border-gray-900"
      : "border-white";
    const ringClass = selected ? "ring-2 ring-blue-600 ring-offset-2" : "";

    return L.divIcon({
      className: "bg-transparent border-0",
      iconSize: [44, 54],
      iconAnchor: [22, 27],
      popupAnchor: [0, -24],
      html: `
        <div class="flex flex-col items-center select-none" aria-label="${name}: ${style.label}, còn ${free} chỗ">
          <span class="flex size-9 items-center justify-center rounded-lg border-2 text-lg font-bold text-white shadow-md ${style.bg} ${borderClass} ${ringClass}">
            P
          </span>
          <span class="mt-0.5 rounded bg-white px-1.5 py-0.2 text-xs font-semibold text-slate-900 shadow">
            ${free}
          </span>
        </div>
      `,
    });
  }, [free, isPrediction, name, selected, style.bg, style.label]);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    if (previewOpen) {
      marker.openPopup();
    } else {
      marker.closePopup();
    }
  }, [previewOpen]);

  return (
    <Marker
      ref={markerRef}
      position={[lat, lng]}
      icon={icon}
      eventHandlers={{
        click: () => onClick(),
      }}
    >
      <Popup
        closeButton={false}
        autoPan={true}
        autoPanPadding={[24, 80]}
        className="parkhust-clean-popup"
        eventHandlers={{
          remove: () => {
            if (previewOpen) onClosePreview();
          },
        }}
      >
        <ParkingPreview
          name={name}
          status={status}
          free={free}
          total={total}
          gateSummary={gateSummary}
          updatedLabel={updatedLabel}
          isPrediction={isPrediction}
          buildingName={buildingName}
          walkMinutes={walkMinutes}
          walkMeters={walkMeters}
          onViewDetail={onViewDetail}
        />
      </Popup>
    </Marker>
  );
}
