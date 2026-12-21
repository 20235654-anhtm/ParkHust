"use client";

// Chức năng 1 – Bản đồ tổng quan: bản đồ thật (react-leaflet + OpenStreetMap) và các lớp trên đó.

import "leaflet/dist/leaflet.css";

import { useEffect, type ReactNode } from "react";
import { MapContainer, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";

import { RouteLayer } from "@/components/directions/route-layer";
import { BuildingMarker } from "@/components/map/building-marker";
import { ParkingMarker } from "@/components/map/parking-marker";
import { UserLocationMarker } from "@/components/map/user-location-marker";
import type { LatLng } from "@/lib/contracts/campus";
import type { ParkingStatus } from "@/lib/status";

type MapParking = LatLng & {
  id: string;
  name: string;
  status: ParkingStatus;
  free: number;
  isPrediction: boolean;
};

type MapBuilding = LatLng & { id: string; name: string };

export type MapFocusTarget = LatLng & {
  key: number;
  zoom?: number;
};

export type MapCanvasProps = {
  parkings: MapParking[];
  buildings: MapBuilding[];
  selectedBuildingId: string | null;
  selectedParkingId: string | null;
  userLocation: (LatLng & { accuracy: number }) | null;
  onParkingClick: (id: string) => void;
  /** Chạm vào vùng trống của bản đồ (dùng để đóng popup) */
  onBackgroundClick: () => void;
  /** Các điểm đường đi khi đang chỉ đường */
  routePoints?: LatLng[] | null;
  ridePoints?: LatLng[] | null;
  walkPoints?: LatLng[] | null;
  /** Điểm cần bản đồ bay tới (khi bấm nút định vị hoặc chọn xem chi tiết nhà xe) */
  focusTarget?: MapFocusTarget | null;
  /** Popup nhà xe: bản đồ tự dịch để popup không tràn mép hay bị lớp nổi che */
  popup?: (LatLng & { id: string; content: ReactNode }) | null;
};

// Phần màn hình bị TopBar, thẻ báo cáo (trên) và sheet đề xuất (dưới) che trên điện thoại, px.
const PAD_TOP: [number, number] = [16, 230];
const PAD_BOTTOM: [number, number] = [16, 210];

function BackgroundClick({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick });
  return null;
}

function MapViewportController({
  focusTarget,
  routePoints,
}: {
  focusTarget?: MapFocusTarget | null;
  routePoints?: LatLng[] | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 18, {
      duration: 0.6,
    });
  }, [focusTarget, map]);

  useEffect(() => {
    if (!routePoints || routePoints.length < 2) return;
    const bounds = routePoints.map((p) => [p.lat, p.lng] as [number, number]);
    map.fitBounds(bounds, {
      paddingTopLeft: [24, 150],
      paddingBottomRight: [24, 290],
      maxZoom: 18,
    });
  }, [routePoints, map]);

  return null;
}

export function MapCanvas({
  parkings,
  buildings,
  selectedBuildingId,
  selectedParkingId,
  userLocation,
  onParkingClick,
  onBackgroundClick,
  routePoints,
  ridePoints,
  walkPoints,
  focusTarget,
  popup,
}: MapCanvasProps) {
  return (
    <MapContainer
      bounds={parkings.map((p) => [p.lat, p.lng] as [number, number])}
      boundsOptions={{ paddingTopLeft: PAD_TOP, paddingBottomRight: PAD_BOTTOM }}
      zoomControl={false}
      className="size-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <BackgroundClick onClick={onBackgroundClick} />
      <MapViewportController focusTarget={focusTarget} routePoints={routePoints} />

      {(routePoints || ridePoints || walkPoints) && (
        <RouteLayer
          points={routePoints ?? undefined}
          ridePoints={ridePoints ?? undefined}
          walkPoints={walkPoints ?? undefined}
        />
      )}

      {buildings.map((b) => (
        <BuildingMarker
          key={`${b.id}-${b.id === selectedBuildingId}`}
          name={b.name}
          lat={b.lat}
          lng={b.lng}
          selected={b.id === selectedBuildingId}
        />
      ))}

      {parkings.map((p) => (
        <ParkingMarker
          key={p.id}
          name={p.name}
          status={p.status}
          free={p.free}
          isPrediction={p.isPrediction}
          lat={p.lat}
          lng={p.lng}
          selected={p.id === selectedParkingId}
          onClick={() => onParkingClick(p.id)}
        />
      ))}

      {userLocation && <UserLocationMarker {...userLocation} />}

      {popup && (
        <Popup
          key={popup.id}
          position={[popup.lat, popup.lng]}
          offset={[0, -20]}
          closeButton={false}
          closeOnClick={false}
          closeOnEscapeKey={false}
          autoPanPaddingTopLeft={PAD_TOP}
          autoPanPaddingBottomRight={PAD_BOTTOM}
          className="[&_.leaflet-popup-content]:m-0! [&_.leaflet-popup-content-wrapper]:p-0!"
        >
          {popup.content}
        </Popup>
      )}
    </MapContainer>
  );
}
