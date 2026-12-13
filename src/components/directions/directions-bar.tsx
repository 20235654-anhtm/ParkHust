// Chức năng 6 – Chỉ đường: thanh nổi trên cùng (từ, đến, thời gian, quãng đường), thay TopBar.

import { ArrowRightIcon, ChevronLeftIcon } from "lucide-react";

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type DirectionsBarProps = {
  from: string;
  parkingName: string;
  buildingName: string | null;
  totalMinutes: number;
  meters: number;
  onBack: () => void;
};

export function DirectionsBar({
  from,
  parkingName,
  buildingName,
  totalMinutes,
  meters,
  onBack,
}: DirectionsBarProps) {
  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="flex items-start gap-2">
        <Button variant="ghost" size="icon" aria-label="Quay lại" onClick={onBack}>
          <ChevronLeftIcon />
        </Button>
        <div className="flex flex-1 flex-col gap-0.5">
          <div>
            <span className="text-muted-foreground">Từ:</span> {from}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-muted-foreground">Đến:</span> {parkingName}
            {buildingName && (
              <>
                <ArrowRightIcon className="size-3.5" /> Tòa {buildingName}
              </>
            )}
          </div>
          <WalkTimeLabel minutes={totalMinutes} meters={meters} />
        </div>
      </CardContent>
    </Card>
  );
}
