"use client";

// Chức năng 6 – Chỉ đường: lớp đường đi, nối THẲNG các điểm bằng nét liền xanh dương.
// TODO: thay bằng đường đi thật theo lối trong trường, điểm lấy từ dịch vụ tìm đường.

import { Polyline } from "react-leaflet";

import type { LatLng } from "@/lib/contracts/campus";

type RouteLayerProps = {
  points: LatLng[];
};

export function RouteLayer({ points }: RouteLayerProps) {
  return <Polyline positions={points} pathOptions={{ color: "#2563eb", weight: 5 }} />;
}
