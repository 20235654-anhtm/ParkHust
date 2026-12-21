"use client";

// Chức năng 6 – Chỉ đường: lớp đường đi theo lối khuôn viên (nét liền xanh dương cho đoạn đi xe, nét đứt xanh lá cho đoạn đi bộ).

import { Polyline } from "react-leaflet";

import type { LatLng } from "@/lib/contracts/campus";

type RouteLayerProps = {
  points?: LatLng[];
  ridePoints?: LatLng[];
  walkPoints?: LatLng[];
};

export function RouteLayer({ points, ridePoints, walkPoints }: RouteLayerProps) {
  const hasSplit = (ridePoints && ridePoints.length > 1) || (walkPoints && walkPoints.length > 1);

  if (!hasSplit && points && points.length > 1) {
    return <Polyline positions={points} pathOptions={{ color: "#2563eb", weight: 5 }} />;
  }

  return (
    <>
      {ridePoints && ridePoints.length > 1 && (
        <Polyline
          positions={ridePoints}
          pathOptions={{ color: "#2563eb", weight: 5, opacity: 0.9 }}
        />
      )}
      {walkPoints && walkPoints.length > 1 && (
        <Polyline
          positions={walkPoints}
          pathOptions={{ color: "#16a34a", weight: 5, dashArray: "8 8", opacity: 0.95 }}
        />
      )}
    </>
  );
}
