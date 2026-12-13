// Chức năng 3 – Đề xuất theo tòa: bottom sheet điện thoại 3 nấc (thu gọn / nửa màn / toàn màn), hỗ trợ bấm hoặc vuốt kéo.

"use client";

import { useRef, useState, type PointerEvent, type ReactNode } from "react";

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { RecommendationCard } from "@/components/recommendation/recommendation-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

export type SheetSnap = "collapsed" | "half" | "full";

type RecommendationItem = {
  parkingId: string;
  kind: string;
  isPrimary: boolean;
  name: string;
  status: ParkingStatus;
  isPrediction: boolean;
  walkMinutes: number;
  free: number;
  total: number;
  gateSummary: string;
  arriveBefore: string;
};

type RecommendationSheetProps = {
  snap: SheetSnap;
  onSnapChange: (next: SheetSnap) => void;
  buildingName: string | null;
  classTime: string;
  items: RecommendationItem[];
  hiddenFullNames: string[];
  onCardClick: (parkingId: string) => void;
  onDirections: (parkingId: string) => void;
  /** Nếu có: hiện thay cho danh sách (đang tải, chưa chọn tòa…) */
  children?: ReactNode;
};

const NEXT_CYCLE: Record<SheetSnap, SheetSnap> = {
  collapsed: "half",
  half: "full",
  full: "collapsed",
};

const STEP_UP: Record<SheetSnap, SheetSnap> = {
  collapsed: "half",
  half: "full",
  full: "full",
};

const STEP_DOWN: Record<SheetSnap, SheetSnap> = {
  full: "half",
  half: "collapsed",
  collapsed: "collapsed",
};

export function RecommendationSheet({
  snap,
  onSnapChange,
  buildingName,
  classTime,
  items,
  hiddenFullNames,
  onCardClick,
  onDirections,
  children,
}: RecommendationSheetProps) {
  const primary = items[0];
  const collapsed = snap === "collapsed";

  const dragStartY = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  function handlePointerDown(e: PointerEvent<HTMLButtonElement>) {
    dragStartY.current = e.clientY;
    setDragOffsetY(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent<HTMLButtonElement>) {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    // Giới hạn biên độ kéo trực quan
    setDragOffsetY(Math.max(-90, Math.min(90, dy)));
  }

  function handlePointerUp(e: PointerEvent<HTMLButtonElement>) {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    dragStartY.current = null;
    setDragOffsetY(0);

    if (Math.abs(dy) < 8) {
      onSnapChange(NEXT_CYCLE[snap]);
    } else if (dy <= -32) {
      onSnapChange(STEP_UP[snap]);
    } else if (dy >= 32) {
      onSnapChange(STEP_DOWN[snap]);
    }
  }

  const heightStyle =
    snap === "full"
      ? "h-[82dvh] sm:h-[min(680px,calc(100dvh-8.5rem))]"
      : snap === "half"
        ? "h-[50dvh] sm:h-[min(430px,52dvh)]"
        : "h-auto";

  return (
    <section
      style={
        dragOffsetY !== 0
          ? { transform: `translateY(${Math.max(-24, dragOffsetY * 0.45)}px)` }
          : undefined
      }
      className={cn(
        "flex flex-col rounded-t-3xl bg-background shadow-[0_-6px_24px_rgba(15,23,42,0.16)] transition-[height,transform] duration-250 ease-out",
        heightStyle,
        dragOffsetY !== 0 && "transition-none",
      )}
    >
      <button
        type="button"
        aria-label="Kéo hoặc chạm để đổi kích thước danh sách đề xuất"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStartY.current = null;
          setDragOffsetY(0);
        }}
        className="flex w-full shrink-0 cursor-grab touch-none flex-col items-center gap-1 py-2.5 active:cursor-grabbing"
      >
        <span className="h-1.5 w-11 rounded-full bg-muted-foreground/35" />
      </button>

      {children ? (
        <div className="px-4 pb-5">{children}</div>
      ) : (
        <>
          {/* Nấc thu gọn: 1 thẻ gọn của nhà xe được đề xuất */}
          {collapsed && primary && (
            <div className="flex flex-col gap-1.5 px-4 pb-5 text-sm">
              <div
                role="button"
                tabIndex={0}
                onClick={() => onCardClick(primary.parkingId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onCardClick(primary.parkingId);
                }}
                className="flex cursor-pointer flex-col gap-1"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-blue-700 uppercase">
                    {primary.kind}
                  </span>
                  <span className="truncate font-semibold">{primary.name}</span>
                  {primary.isPrediction && <PredictionBadge />}
                  <Badge
                    className={cn(
                      "ml-auto shrink-0",
                      PARKING_STATUS[primary.status].badge,
                    )}
                  >
                    {PARKING_STATUS[primary.status].label}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  <WalkTimeLabel minutes={primary.walkMinutes} /> · Còn{" "}
                  <span className="font-medium text-foreground">{primary.free}</span>{" "}
                  chỗ · Cổng: {primary.gateSummary}
                </div>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Có mặt trước{" "}
                  <span className="text-sm font-semibold text-foreground">
                    {primary.arriveBefore}
                  </span>
                </span>
                <Button size="sm" onClick={() => onDirections(primary.parkingId)}>
                  Chỉ đường
                </Button>
              </div>
            </div>
          )}

          {/* Nấc nửa màn / toàn màn: danh sách 1 Đề xuất + 2 Dự phòng */}
          {!collapsed && (
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Nhà xe phù hợp cho {buildingName} · vào lớp {classTime}
                </h2>
              </div>
              {items.map((item) => (
                <RecommendationCard
                  key={item.parkingId}
                  kind={item.kind}
                  isPrimary={item.isPrimary}
                  name={item.name}
                  status={item.status}
                  isPrediction={item.isPrediction}
                  walkMinutes={item.walkMinutes}
                  free={item.free}
                  total={item.total}
                  gateSummary={item.gateSummary}
                  arriveBefore={item.arriveBefore}
                  onClick={() => onCardClick(item.parkingId)}
                  onDirections={() => onDirections(item.parkingId)}
                />
              ))}
              {hiddenFullNames.length > 0 && (
                <p className="pt-1 text-center text-xs text-muted-foreground">
                  Nhà xe đã đầy: {hiddenFullNames.join(", ")} (ẩn)
                </p>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
