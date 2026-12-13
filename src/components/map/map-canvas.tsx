// Chức năng 1 – Bản đồ tổng quan: bản đồ thực OpenStreetMap (react-leaflet) hiển thị khuôn viên HUST.

"use client";

import { MapContainer, TileLayer } from "react-leaflet";

import { RouteLayer } from "@/components/directions/route-layer";
import { BuildingMarker } from "@/components/map/building-marker";
import { MapViewportController } from "@/components/map/map-viewport-controller";
import { ParkingMarker } from "@/components/map/parking-marker";
import { UserLocationMarker } from "@/components/map/user-location-marker";
import type { BuildingDto, Coordinates, ParkingSummaryDto } from "@/types/parking";

export type MapCanvasProps = {
  center: Coordinates;
  zoom: number;
  parkings: ParkingSummaryDto[];
  buildings: BuildingDto[];
  selectedBuildingId: string | null;
  selectedBuildingName: string | null;
  selectedParkingId: string | null;
  previewParkingId: string | null;
  userLocation: (Coordinates & { accuracy: number }) | null;
  followLocation: Coordinates | null;
  focusPoint: (Coordinates & { nonce: number; zoom?: number }) | null;
  routeFitKey: string | null;
  routePaths: {
    toParkingPath: Coordinates[];
    toBuildingPath: Coordinates[];
    fullPath: Coordinates[];
  } | null;
  onParkingClick: (id: string) => void;
  onClosePreview: () => void;
  onViewParkingDetail: (id: string) => void;
  onBuildingClick: (id: string) => void;
  onMapBackgroundClick: (coord: Coordinates) => void;
  onUserDragMap: () => void;
};

export function MapCanvas({
  center,
  zoom,
  parkings,
  buildings,
  selectedBuildingId,
  selectedBuildingName,
  selectedParkingId,
  previewParkingId,
  userLocation,
  followLocation,
  focusPoint,
  routeFitKey,
  routePaths,
  onParkingClick,
  onClosePreview,
  onViewParkingDetail,
  onBuildingClick,
  onMapBackgroundClick,
  onUserDragMap,
}: MapCanvasProps) {
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={zoom}
      zoomControl={false}
      className="size-full bg-slate-100"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapViewportController
        focusPoint={focusPoint}
        followLocation={followLocation}
        routeFitKey={routeFitKey}
        fitPoints={routePaths ? routePaths.fullPath : null}
        onMapClick={onMapBackgroundClick}
        onUserDragMap={onUserDragMap}
      />

      {routePaths && (
        <RouteLayer
          toParkingPath={routePaths.toParkingPath}
          toBuildingPath={routePaths.toBuildingPath}
        />
      )}

      {buildings.map((b) => (
        <BuildingMarker
          key={b.id}
          name={b.name}
          lat={b.lat}
          lng={b.lng}
          selected={b.id === selectedBuildingId}
          onClick={() => onBuildingClick(b.id)}
        />
      ))}

      {parkings.map((p) => (
        <ParkingMarker
          key={p.id}
          id={p.id}
          name={p.name}
          lat={p.lat}
          lng={p.lng}
          status={p.status}
          free={p.free}
          total={p.total}
          gateSummary={p.gateSummary}
          updatedLabel={p.updatedLabel}
          isPrediction={p.isPrediction}
          buildingName={selectedBuildingName}
          walkMinutes={p.walkToBuilding.minutes}
          walkMeters={p.walkToBuilding.meters}
          selected={p.id === selectedParkingId}
          previewOpen={p.id === previewParkingId}
          onClick={() => onParkingClick(p.id)}
          onClosePreview={onClosePreview}
          onViewDetail={() => onViewParkingDetail(p.id)}
        />
      ))}

      {userLocation && (
        <UserLocationMarker
          lat={userLocation.lat}
          lng={userLocation.lng}
          accuracy={userLocation.accuracy}
        />
      )}
    </MapContainer>
  );
}
