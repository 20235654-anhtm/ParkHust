// Chức năng 1 – Bản đồ tổng quan: vỏ bọc tải động MapCanvas (ssr: false) để Leaflet chỉ chạy trên trình duyệt.

"use client";

import dynamic from "next/dynamic";

import type { MapCanvasProps } from "@/components/map/map-canvas";

const DynamicMapCanvas = dynamic(
  () => import("@/components/map/map-canvas").then((mod) => mod.MapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex size-full items-center justify-center bg-slate-100 text-sm text-muted-foreground">
        Đang tải bản đồ khuôn viên HUST…
      </div>
    ),
  },
);

export function MapView(props: MapCanvasProps) {
  return (
    <div className="relative isolate z-0 size-full overflow-hidden">
      <DynamicMapCanvas {...props} />
    </div>
  );
}
