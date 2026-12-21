// Chức năng 3 – Đề xuất theo tòa: bottom sheet 3 nấc (thu gọn / nửa màn / toàn màn), vuốt kéo mượt theo tay.
// Máy tính (≥1024px): thành panel trái cố định, luôn hiện đủ danh sách.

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
  walkMeters?: number;
  free: number;
  total: number;
  gateSummary: string;
  arriveBefore: string;
  /** Giờ "Có mặt trước" đã qua */
  isLate: boolean;
};

type RecommendationSheetProps = {
  snap: SheetSnap;
  onCycleSnap: () => void;
  onSnapChange?: (next: SheetSnap) => void;
  buildingName: string | null;
  classTime: string;
  items: RecommendationItem[];
  hiddenFullNames: string[];
  onCardClick: (parkingId: string) => void;
  onDirections: (parkingId: string) => void;
  /** Nếu có: hiện thay cho danh sách (đang tải, chưa chọn tòa…) */
  children?: ReactNode;
};

const SNAP_HEIGHT: Record<SheetSnap, string> = {
  collapsed: "h-34",
  half: "h-[50dvh]",
  full: "h-[calc(100dvh-4.5rem)]",
};

function getSnapPixels(target: SheetSnap): number {
  const vh = typeof window !== "undefined" ? window.innerHeight : 844;
  if (target === "collapsed") return 136;
  if (target === "half") return Math.round(vh * 0.5);
  return Math.max(360, vh - 72);
}

function resolveNearestSnap(
  heightPx: number,
  velocityPxPerMs: number,
  currentSnap: SheetSnap,
): SheetSnap {
  const order: SheetSnap[] = ["collapsed", "half", "full"];
  const idx = order.indexOf(currentSnap);

  // Vuốt nhanh (flick): nhảy nấc theo chiều vuốt ngay cả khi quãng đường ngắn
  if (velocityPxPerMs <= -0.35) {
    return order[Math.min(order.length - 1, idx + 1)];
  }
  if (velocityPxPerMs >= 0.35) {
    return order[Math.max(0, idx - 1)];
  }

  // Thả tay chậm: hít vào nấc có chiều cao gần nhất
  let best: SheetSnap = currentSnap;
  let bestDist = Infinity;
  for (const candidate of order) {
    const d = Math.abs(heightPx - getSnapPixels(candidate));
    if (d < bestDist) {
      bestDist = d;
      best = candidate;
    }
  }
  return best;
}

export function RecommendationSheet({
  snap,
  onCycleSnap,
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
  const sectionRef = useRef<HTMLElement | null>(null);

  const dragStateRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    lastY: number;
    lastTs: number;
    velocity: number;
    moved: boolean;
  } | null>(null);

  const [draggingHeightPx, setDraggingHeightPx] = useState<number | null>(null);
  const isDragging = draggingHeightPx !== null;

  // Khi đang kéo hoặc ở nấc half/full thì hiện danh sách đầy đủ để thấy các card trượt lên mượt mà
  const showExpandedContent =
    snap !== "collapsed" || (draggingHeightPx !== null && draggingHeightPx > 175);

  function startDrag(e: PointerEvent<HTMLElement>) {
    // Chỉ kích hoạt cử chỉ vuốt trên màn hình điện thoại (< 1024px)
    if (typeof window !== "undefined" && window.innerWidth >= 1024) return;
    // Không chặn thao tác bấm vào nút "Chỉ đường"
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest("button[data-no-drag='true']")) return;

    const measuredHeight =
      sectionRef.current?.getBoundingClientRect().height ?? getSnapPixels(snap);

    dragStateRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: measuredHeight,
      lastY: e.clientY,
      lastTs: e.timeStamp,
      velocity: 0,
      moved: false,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveDrag(e: PointerEvent<HTMLElement>) {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;

    const totalDy = e.clientY - st.startY;
    if (!st.moved && Math.abs(totalDy) < 5) return;
    st.moved = true;

    const dt = Math.max(1, e.timeStamp - st.lastTs);
    st.velocity = (e.clientY - st.lastY) / dt;
    st.lastY = e.clientY;
    st.lastTs = e.timeStamp;

    const minH = 120;
    const maxH = getSnapPixels("full") + 16;
    const nextHeight = Math.max(minH, Math.min(maxH, st.startHeight - totalDy));
    setDraggingHeightPx(nextHeight);
  }

  function endDrag(e: PointerEvent<HTMLElement>, allowTapCycle: boolean) {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragStateRef.current = null;

    const totalDy = e.clientY - st.startY;
    const currentHeight = st.startHeight - totalDy;
    setDraggingHeightPx(null);

    if (!st.moved) {
      if (allowTapCycle) onCycleSnap();
      return;
    }

    if (onSnapChange) {
      const nextSnap = resolveNearestSnap(currentHeight, st.velocity, snap);
      onSnapChange(nextSnap);
    } else {
      onCycleSnap();
    }
  }

  function cancelDrag() {
    dragStateRef.current = null;
    setDraggingHeightPx(null);
  }

  return (
    <section
      ref={sectionRef}
      style={
        draggingHeightPx !== null ? { height: `${draggingHeightPx}px` } : undefined
      }
      className={cn(
        "flex flex-col overflow-hidden rounded-t-2xl bg-background shadow-[0_-4px_16px_rgba(0,0,0,0.12)] transition-[height] duration-250 ease-out lg:h-full lg:rounded-none lg:shadow-none",
        draggingHeightPx === null && (children ? "" : SNAP_HEIGHT[snap]),
        isDragging && "transition-none select-none",
      )}
    >
      {/* Thanh tay nắm: vừa vuốt kéo mượt, vừa bấm để chuyển nấc */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Vuốt hoặc chạm để đổi kích thước danh sách đề xuất"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onCycleSnap();
        }}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={(e) => endDrag(e, true)}
        onPointerCancel={cancelDrag}
        className="flex w-full shrink-0 cursor-grab touch-none justify-center py-2.5 active:cursor-grabbing lg:hidden"
      >
        <span className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
      </div>

      {children ? (
        <div className="p-4 pt-0 lg:pt-4">{children}</div>
      ) : (
        <>
          {/* Nấc thu gọn (chỉ điện thoại): cho phép đặt tay vào bất kỳ đâu trên thẻ thu gọn để vuốt lên */}
          {!showExpandedContent && primary && (
            <div
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, false)}
              onPointerCancel={cancelDrag}
              className="flex touch-none flex-col gap-1 px-4 pb-4 text-sm lg:hidden"
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!isDragging) onCardClick(primary.parkingId);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onCardClick(primary.parkingId);
                }}
                className="flex cursor-pointer flex-col gap-1"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-blue-700 uppercase">
                    {primary.kind}
                  </span>
                  <span className="font-medium">{primary.name}</span>
                  {primary.isPrediction && <PredictionBadge />}
                  <Badge className={cn("ml-auto", PARKING_STATUS[primary.status].badge)}>
                    {PARKING_STATUS[primary.status].label}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-1 text-muted-foreground">
                  <WalkTimeLabel minutes={primary.walkMinutes} /> · Còn {primary.free} chỗ ·
                  Cổng: {primary.gateSummary}
                </div>
              </div>
              <div className="flex items-center justify-between">
                {primary.isLate ? (
                  <span className="font-semibold text-red-700">Đã sát giờ, nên đi ngay</span>
                ) : (
                  <span>
                    Có mặt trước{" "}
                    <span className="font-semibold">{primary.arriveBefore}</span>
                  </span>
                )}
                <Button
                  size="sm"
                  data-no-drag="true"
                  onClick={() => onDirections(primary.parkingId)}
                >
                  Chỉ đường
                </Button>
              </div>
            </div>
          )}

          {!showExpandedContent && !primary && (
            <div
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, false)}
              onPointerCancel={cancelDrag}
              className="touch-none px-4 pb-4 text-sm text-muted-foreground lg:hidden"
            >
              Hiện tất cả các nhà xe đều đã đầy.
            </div>
          )}

          {/* Nấc nửa màn / toàn màn (hoặc đang trong lúc vuốt mở lên), và luôn hiện trên máy tính */}
          <div
            className={cn(
              "min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 lg:flex lg:pt-4",
              showExpandedContent ? "flex" : "hidden",
            )}
          >
            <h2
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, false)}
              onPointerCancel={cancelDrag}
              className="shrink-0 touch-none py-0.5 text-sm font-medium lg:touch-auto"
            >
              Nhà xe phù hợp cho {buildingName} · vào lớp {classTime}
            </h2>
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Hiện không còn nhà xe nào trống cho tòa {buildingName}.
              </p>
            ) : (
              items.map((item) => (
                <RecommendationCard
                  key={item.parkingId}
                  kind={item.kind}
                  isPrimary={item.isPrimary}
                  name={item.name}
                  status={item.status}
                  isPrediction={item.isPrediction}
                  walkMinutes={item.walkMinutes}
                  walkMeters={item.walkMeters}
                  free={item.free}
                  total={item.total}
                  gateSummary={item.gateSummary}
                  arriveBefore={item.arriveBefore}
                  isLate={item.isLate}
                  onClick={() => onCardClick(item.parkingId)}
                  onDirections={() => onDirections(item.parkingId)}
                />
              ))
            )}
            {hiddenFullNames.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Nhà xe đã đầy: {hiddenFullNames.join(", ")} (ẩn)
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
