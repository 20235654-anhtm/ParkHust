// Chức năng 2 – Chi tiết nhà xe: sheet chi tiết, thay chỗ RecommendationSheet khi mở.
// Điện thoại: thẻ dưới đáy; máy tính (≥1024px): nội dung panel trái, có nút quay lại.
// TODO: cân nhắc dùng Drawer có snapPoints cho bản điện thoại (hiện là khung cố định).

import { ChevronLeftIcon, XIcon } from "lucide-react";

import { CapacityBar } from "@/components/parking/capacity-bar";
import { CrowdForecastChart } from "@/components/parking/crowd-forecast-chart";
import { GateStatus } from "@/components/parking/gate-status";
import { ParkingInfoList } from "@/components/parking/parking-info-list";
import { PredictionBadge } from "@/components/parking/prediction-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { PARKING_STATUS, type ParkingStatus } from "@/lib/status";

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
    }[];
    price: string;
    hours: string;
    vehicles: string;
    walk: { minutes: number; meters: number };
  };
  /** "Cập nhật 06:41" hoặc "Dự đoán theo Thứ Hai, 06:40" */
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
  const occupied = Math.max(0, parking.total - parking.free);

  return (
    <section className="flex h-[85dvh] flex-col rounded-t-2xl bg-background shadow-[0_-4px_16px_rgba(0,0,0,0.12)] lg:h-full lg:rounded-none lg:shadow-none">
      <div className="mx-auto mt-2 h-1.5 w-12 shrink-0 rounded-full bg-muted lg:hidden" />

      <header className="flex items-start gap-2 px-4 pt-3">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Quay lại"
          className="hidden lg:inline-flex"
          onClick={onClose}
        >
          <ChevronLeftIcon />
        </Button>
        <div className="flex-1">
          <h2 className="text-lg font-semibold">{parking.name}</h2>
          <div className="mt-1 flex items-center gap-2">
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
          className="lg:hidden"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium">Chỗ trống</h3>
            <span className="text-sm font-semibold tabular-nums text-blue-700">
              Đang gửi: {occupied} xe
            </span>
          </div>
          <CapacityBar
            free={parking.free}
            total={parking.total}
            status={parking.status}
          />
        </div>

        <Separator />

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Cổng</h3>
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
        />

        <Button size="lg" className="mt-2" onClick={onDirections}>
          Chỉ đường đến đây
        </Button>
      </div>
    </section>
  );
}
