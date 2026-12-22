// Chức năng 6 – Chỉ đường: khung tóm tắt ở đáy màn chỉ đường (thay chỗ sheet đề xuất).

import { BikeIcon, FootprintsIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DirectionsStepDto } from "@/types/parking";

type DirectionsStepsProps = {
  /** null khi chưa cho phép định vị: chỉ hiện đoạn đi bộ nhà xe → tòa */
  rideMinutes: number | null;
  walkMinutes: number;
  buildingName: string | null;
  /** null: không cần nhắc giờ có mặt */
  arriveBefore: string | null;
  /** Giờ "Có mặt trước" đã qua */
  isLate: boolean;
  steps?: DirectionsStepDto[];
  /** Người dùng ở ngoài khu vực trường nên không vẽ đoạn đi xe */
  outsideCampusArea?: boolean;
  onFinish: () => void;
};

export function DirectionsSteps({
  rideMinutes,
  walkMinutes,
  buildingName,
  arriveBefore,
  isLate,
  steps,
  outsideCampusArea = false,
  onFinish,
}: DirectionsStepsProps) {
  return (
    <section className="flex flex-col gap-2 rounded-t-2xl bg-background p-4 text-sm shadow-[0_-4px_16px_rgba(0,0,0,0.12)] lg:h-full lg:rounded-none lg:shadow-none">
      {rideMinutes !== null && (
        <div className="flex items-center gap-2">
          {/* Mẫu nét vẽ, trùng màu với RouteLayer */}
          <span aria-hidden="true" className="w-7 shrink-0 border-t-4 border-blue-600" />
          <BikeIcon className="size-4 shrink-0 text-blue-600" />
          <span>Đến nhà xe: đi xe máy ~{rideMinutes} phút</span>
        </div>
      )}
      {outsideCampusArea && (
        <div className="text-muted-foreground">
          Bạn đang ở ngoài khu vực trường nên bản đồ chỉ hiện đoạn từ nhà xe đến tòa.
        </div>
      )}
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="w-7 shrink-0 border-t-4 border-dashed border-green-600"
        />
        <FootprintsIcon className="size-4 shrink-0 text-green-600" />
        <span>
          Từ nhà xe đến {buildingName ?? "tòa học"}: đi bộ {walkMinutes} phút
        </span>
      </div>
      <div>
        {isLate ? (
          <span className="font-semibold text-red-700">Đã sát giờ, nên đi ngay</span>
        ) : arriveBefore && (
          <span>
            Có mặt ở nhà xe trước <span className="font-semibold">{arriveBefore}</span>
          </span>
        )}
      </div>

      {steps && steps.length > 0 && (
        <ol className="mt-1 flex flex-col gap-1 border-t pt-2 text-xs text-muted-foreground">
          {steps.map((step, index) => (
            <li key={`${step.mode}-${index}`} className="flex justify-between gap-2">
              <span>
                {index + 1}. {step.instruction}
              </span>
              <span className="shrink-0 font-medium text-foreground">
                {step.durationMinutes}&apos; ({step.distanceMeters} m)
              </span>
            </li>
          ))}
        </ol>
      )}

      <Button size="lg" variant="outline" className="mt-2" onClick={onFinish}>
        Kết thúc
      </Button>
    </section>
  );
}
