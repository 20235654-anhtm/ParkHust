// Chức năng 3 – Đề xuất theo tòa: bottom sheet 3 nấc (thu gọn / nửa màn / toàn màn).
// Máy tính (≥1024px): thành panel trái cố định, luôn hiện đủ danh sách.
// TODO: kéo tay nắm để đổi nấc (hiện chỉ bấm để chuyển nấc); cân nhắc Drawer snapPoints.

import type { ReactNode } from "react";

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { RecommendationCard } from "@/components/recommendation/recommendation-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

type SheetSnap = "collapsed" | "half" | "full";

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
  onCycleSnap: () => void;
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
  collapsed: "",
  half: "h-[50dvh]",
  full: "h-[calc(100dvh-4.5rem)]",
};

export function RecommendationSheet({
  snap,
  onCycleSnap,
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

  return (
    <section
      className={cn(
        "flex flex-col rounded-t-2xl bg-background shadow-[0_-4px_16px_rgba(0,0,0,0.12)] lg:h-full lg:rounded-none lg:shadow-none",
        SNAP_HEIGHT[snap],
      )}
    >
      <button
        type="button"
        aria-label="Đổi kích thước danh sách đề xuất"
        onClick={onCycleSnap}
        className="flex w-full shrink-0 justify-center py-2 lg:hidden"
      >
        <span className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
      </button>

      {children ? (
        <div className="p-4 pt-0 lg:pt-4">{children}</div>
      ) : (
        <>
          {/* Nấc thu gọn (chỉ điện thoại): 1 dòng nhà xe đề xuất */}
          {collapsed && primary && (
            <div className="flex flex-col gap-1 px-4 pb-4 text-sm lg:hidden">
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
              <div className="flex items-center justify-between">
                <span>
                  Có mặt trước{" "}
                  <span className="font-semibold">{primary.arriveBefore}</span>
                </span>
                <Button size="sm" onClick={() => onDirections(primary.parkingId)}>
                  Chỉ đường
                </Button>
              </div>
            </div>
          )}

          {/* Nấc nửa màn / toàn màn, và luôn hiện trên máy tính */}
          <div
            className={cn(
              "flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 lg:flex lg:pt-4",
              collapsed ? "hidden" : "flex",
            )}
          >
            <h2 className="text-sm font-medium">
              Nhà xe phù hợp cho {buildingName} · vào lớp {classTime}
            </h2>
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
