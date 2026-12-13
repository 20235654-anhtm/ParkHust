// Chức năng 1 – Bản đồ tổng quan: bản đồ GIẢ (nền lưới), đặt các huy hiệu bằng top/left %.
// TODO: thay bằng bản đồ thật (react-leaflet + OpenStreetMap) theo file thiết kế.

import type { ReactNode } from "react";

import { BuildingMarker } from "@/components/map/building-marker";
import { ParkingMarker } from "@/components/map/parking-marker";
import { UserLocationMarker } from "@/components/map/user-location-marker";
import type { ParkingStatus } from "@/lib/status";

type MapParking = {
  id: string;
  name: string;
  status: ParkingStatus;
  free: number;
  isPrediction: boolean;
  top: number;
  left: number;
};

type MapBuilding = {
  id: string;
  name: string;
  top: number;
  left: number;
};

type MapViewProps = {
  parkings: MapParking[];
  buildings: MapBuilding[];
  selectedBuildingId: string | null;
  selectedParkingId: string | null;
  userLocation: { top: number; left: number; accuracy: number } | null;
  onParkingClick: (id: string) => void;
  /** Chạm vào vùng trống của bản đồ (dùng để đóng popup) */
  onBackgroundClick: () => void;
  /** Lớp đường đi, vẽ dưới các huy hiệu */
  routeLayer?: ReactNode;
  /** Lớp nổi trên huy hiệu (ParkingPreview) */
  children?: ReactNode;
};

export function MapView({
  parkings,
  buildings,
  selectedBuildingId,
  selectedParkingId,
  userLocation,
  onParkingClick,
  onBackgroundClick,
  routeLayer,
  children,
}: MapViewProps) {
  return (
    <div
      className="absolute inset-0 overflow-hidden bg-slate-100 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-size-[40px_40px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onBackgroundClick();
      }}
    >
      {routeLayer}

      {buildings.map((b) => (
        <BuildingMarker
          key={b.id}
          name={b.name}
          top={b.top}
          left={b.left}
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
          top={p.top}
          left={p.left}
          selected={p.id === selectedParkingId}
          onClick={() => onParkingClick(p.id)}
        />
      ))}

      {userLocation && (
        <UserLocationMarker
          top={userLocation.top}
          left={userLocation.left}
          accuracy={userLocation.accuracy}
        />
      )}

      {children}
    </div>
  );
}
