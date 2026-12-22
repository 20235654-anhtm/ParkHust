"use client";

// Chức năng 1 – Bản đồ tổng quan: bản đồ thật (react-leaflet + OpenStreetMap) và các lớp trên đó.

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MapContainer, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";

import { RouteLayer } from "@/components/directions/route-layer";
import { BuildingMarker } from "@/components/map/building-marker";
import { ParkingMarker } from "@/components/map/parking-marker";
import { UserLocationMarker } from "@/components/map/user-location-marker";
import { placeBuildingLabels, type BuildingLabelKind } from "@/lib/building-labels";
import type { BuildingId, LatLng, VehicleType } from "@/lib/contracts/campus";
import { BUILDING_OUTLINES } from "@/lib/contracts/campus-outlines";
import { MESSAGES, type Locale } from "@/lib/i18n";
import type { ParkingStatus } from "@/lib/status";

type MapParking = LatLng & {
  id: string;
  name: string;
  status: ParkingStatus;
  free: number;
  total: number;
  isPrediction: boolean;
  vehicleTypes: readonly VehicleType[];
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
  /** Tòa đã đánh sao, luôn hiện tên */
  savedBuildingIds: string[];
  onParkingClick: (id: string) => void;
  onBuildingClick: (id: string) => void;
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
  /** Di chuyển bản đồ tới 1 điểm (nút định vị, chọn nhà xe) */
  focusPoint?: (LatLng & { nonce: number; zoom?: number }) | null;
  onUserLocationChange?: (lat: number, lng: number) => void;
  locale?: Locale;
};

// Phần màn hình bị TopBar, thẻ báo cáo (trên) và sheet đề xuất (dưới) che trên điện thoại, px.
const PAD_TOP: [number, number] = [16, 230];
const PAD_BOTTOM: [number, number] = [16, 210];

function BackgroundClick({ onClick }: { onClick: () => void }) {
  useMapEvents({ click: onClick });
  return null;
}

// Từ mức phóng này huy hiệu đầy đủ của 7 nhà xe không còn đè lên nhau, và tên các tòa được hiện
const DETAIL_ZOOM = 17;

type CampusMarkersProps = Pick<
  MapCanvasProps,
  | "parkings"
  | "buildings"
  | "selectedParkingId"
  | "selectedBuildingId"
  | "savedBuildingIds"
  | "onParkingClick"
  | "onBuildingClick"
> & {
  /** Đang chỉ đường: chỉ giữ tòa đích cho đỡ rối */
  onlySelectedBuilding: boolean;
  locale: Locale;
};

function CampusMarkers({
  parkings,
  buildings,
  selectedParkingId,
  selectedBuildingId,
  savedBuildingIds,
  onParkingClick,
  onBuildingClick,
  onlySelectedBuilding,
  locale,
}: CampusMarkersProps) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const isFar = zoom < DETAIL_ZOOM;

  const labels = useMemo(() => {
    const kindOf = (id: string): BuildingLabelKind => {
      if (id === selectedBuildingId) return "selected";
      return savedBuildingIds.includes(id) ? "saved" : "other";
    };
    const toPoint = (p: LatLng) => map.project([p.lat, p.lng], zoom);

    return placeBuildingLabels(
      buildings
        .map((b) => ({ id: b.id, name: b.name, kind: kindOf(b.id), point: toPoint(b) }))
        .filter((b) => b.kind === "selected" || !onlySelectedBuilding)
        .filter((b) => b.kind !== "other" || !isFar),
      parkings.map((p) => ({
        point: toPoint(p),
        compact: isFar && p.id !== selectedParkingId,
      })),
    );
  }, [
    buildings,
    isFar,
    map,
    onlySelectedBuilding,
    parkings,
    savedBuildingIds,
    selectedBuildingId,
    selectedParkingId,
    zoom,
  ]);

  return (
    <>
      {labels.map((label) => {
        const building = buildings.find((b) => b.id === label.id);
        if (!building) return null;
        return (
          <BuildingMarker
            key={building.id}
            name={building.name}
            lat={building.lat}
            lng={building.lng}
            kind={label.kind}
            side={label.side}
            tip={label.tip}
            offsetX={label.offset.x}
            offsetY={label.offset.y}
            outline={BUILDING_OUTLINES[building.id as BuildingId]}
            locale={locale}
            onClick={() => onBuildingClick(building.id)}
          />
        );
      })}

      {parkings.map((p) => (
        <ParkingMarker
          key={p.id}
          name={p.name}
          status={p.status}
          free={p.free}
          total={p.total}
          vehicleTypes={p.vehicleTypes}
          lat={p.lat}
          lng={p.lng}
          compact={isFar}
          selected={p.id === selectedParkingId}
          locale={locale}
          onClick={() => onParkingClick(p.id)}
        />
      ))}
    </>
  );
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
  savedBuildingIds,
  onParkingClick,
  onBuildingClick,
  onBackgroundClick,
  routePoints,
  ridePoints,
  walkPoints,
  focusTarget,
  popup,
  onUserLocationChange,
  locale = "vi",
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

      <CampusMarkers
        parkings={parkings}
        buildings={buildings}
        selectedParkingId={selectedParkingId}
        selectedBuildingId={selectedBuildingId}
        savedBuildingIds={savedBuildingIds}
        onParkingClick={onParkingClick}
        onBuildingClick={onBuildingClick}
        onlySelectedBuilding={Boolean(routePoints)}
        locale={locale}
      />

      {userLocation && (
        <UserLocationMarker
          {...userLocation}
          title={MESSAGES[locale].directions.myLocation}
          onDragEnd={onUserLocationChange}
        />
      )}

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
