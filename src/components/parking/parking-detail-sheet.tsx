// Chức năng 2 – Chi tiết nhà xe: bottom sheet chi tiết trên điện thoại (hỗ trợ kéo xuống hoặc bấm ✕ để đóng).

"use client";

import { XIcon } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";

import { CapacityBar } from "@/components/parking/capacity-bar";
import { CrowdForecastChart } from "@/components/parking/crowd-forecast-chart";
import { GateStatus } from "@/components/parking/gate-status";
import { ParkingInfoList } from "@/components/parking/parking-info-list";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";
import { cn } from "@/lib/utils";

type ParkingDetailSheetProps = {
  parking: {
    name: string;
    status: ParkingStatus;
    free: number;
    total: number;
    isPrediction: boolean;
    gates: {
      name: string;
      status: ParkingStatus;
      label: string;
      perMinute: number;
      updatedAt?: string;
    }[];
    price: string;
    hours: string;
    vehicles: string;
    walk: { minutes: number; meters: number };
    walkFromUser?: { minutes: number; meters: number } | null;
  };
  /** "Cập nhật 06:41" hoặc "Dự đoán theo Thứ Hai, 07:00" */
  updatedLabel: string;
  buildingName: string | null;
  forecast: {
    dayLabel: string;
    isPrediction: boolean;
    currentHour: number;
    hours: { hour: number; level: number }[];
  };
  onClose: () => void;
  onDirections: () => void;
};

export function ParkingDetailSheet({
  parking,
  updatedLabel,
  buildingName,
  forecast,
  onClose,
  onDirections,
}: ParkingDetailSheetProps) {
  const dragStartY = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    dragStartY.current = e.clientY;
    setDragY(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragStartY.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartY.current);
    setDragY(dy);
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    dragStartY.current = null;
    setDragY(0);
    if (dy > 65) {
      onClose();
    }
  }

  return (
    <section
      style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
      className={cn(
        "flex h-[78dvh] flex-col rounded-t-3xl bg-background shadow-[0_-6px_24px_rgba(15,23,42,0.18)] transition-transform duration-200 ease-out sm:h-[min(650px,calc(100dvh-9rem))]",
        dragY > 0 && "transition-none",
      )}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStartY.current = null;
          setDragY(0);
        }}
        className="flex w-full shrink-0 cursor-grab touch-none justify-center py-2.5 active:cursor-grabbing"
      >
        <div className="h-1.5 w-11 rounded-full bg-muted-foreground/35" />
      </div>

      <header className="flex items-start gap-2 px-4 pt-1">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold">{parking.name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge className={PARKING_STATUS[parking.status].badge}>
              {PARKING_STATUS[parking.status].label}
            </Badge>
            {parking.isPrediction && <PredictionBadge />}
            <span className="ml-auto text-xs text-muted-foreground">
              {updatedLabel}
            </span>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Đóng"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pb-6">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Chỗ trống</h3>
          <CapacityBar
            free={parking.free}
            total={parking.total}
            status={parking.status}
          />
        </div>

        <Separator />

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Tình trạng cổng</h3>
          <GateStatus gates={parking.gates} />
        </div>

        <Separator />

        <CrowdForecastChart
          dayLabel={forecast.dayLabel}
          isPrediction={forecast.isPrediction}
          currentHour={forecast.currentHour}
          hours={forecast.hours}
        />

        <Separator />

        <ParkingInfoList
          price={parking.price}
          hours={parking.hours}
          vehicles={parking.vehicles}
          buildingName={buildingName}
          walk={parking.walk}
          walkFromUser={parking.walkFromUser}
        />

        <Button size="lg" className="mt-1 shrink-0" onClick={onDirections}>
          Chỉ đường đến đây
        </Button>
      </div>
    </section>
  );
}
