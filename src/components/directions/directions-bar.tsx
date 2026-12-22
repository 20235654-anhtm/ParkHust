// Chức năng 6 – Chỉ đường: thanh nổi trên cùng (từ, đến, thời gian, quãng đường), thay TopBar.

import { ArrowRightIcon, ChevronLeftIcon, ClockIcon } from "lucide-react";

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type DirectionsBarProps = {
  from: string;
  parkingName: string;
  buildingName: string | null;
  totalMinutes: number;
  meters: number;
  /** Tổng đã gồm đoạn đi xe máy; false khi tuyến chỉ có đoạn đi bộ */
  includesRide: boolean;
  onBack: () => void;
};

export function DirectionsBar({
  from,
  parkingName,
  buildingName,
  totalMinutes,
  meters,
  includesRide,
  onBack,
}: DirectionsBarProps) {
  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="flex items-start gap-2 text-base">
        <Button variant="ghost" size="icon" aria-label="Quay lại" onClick={onBack}>
          <ChevronLeftIcon />
        </Button>
        <div className="flex flex-1 flex-col gap-0.5">
          <div>
            <span className="text-muted-foreground">Từ:</span>{" "}
            <span className="font-medium">{from}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1 font-medium">
            <span className="font-normal text-muted-foreground">Đến:</span> {parkingName}
            {buildingName && (
              <>
                <ArrowRightIcon className="size-4" /> Tòa {buildingName}
              </>
            )}
          </div>
          {includesRide ? (
            <span className="inline-flex items-center gap-1 font-medium">
              <ClockIcon className="size-4 shrink-0 text-muted-foreground" />
              Tổng {totalMinutes} phút
              <span className="font-normal text-muted-foreground">· {meters} m</span>
            </span>
          ) : (
            <WalkTimeLabel minutes={totalMinutes} meters={meters} />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
