"use client";

// Chức năng 1 – Bản đồ tổng quan: vỏ tải MapCanvas chỉ ở trình duyệt (Leaflet không chạy được trên server).

import dynamic from "next/dynamic";

import type { MapCanvasProps } from "@/components/map/map-canvas";
import { Skeleton } from "@/components/ui/skeleton";

const MapCanvas = dynamic(
  () => import("@/components/map/map-canvas").then((m) => m.MapCanvas),
  { ssr: false, loading: () => <Skeleton className="size-full rounded-none" /> },
);

export function MapView(props: MapCanvasProps) {
  return (
    // isolate: giữ z-index của Leaflet nằm dưới các lớp nổi
    <div className="absolute inset-0 isolate">
      <MapCanvas {...props} />
    </div>
  );
}
