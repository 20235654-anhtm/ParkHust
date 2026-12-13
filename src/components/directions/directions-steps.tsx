// Chức năng 6 & 7 – Chỉ đường & Thời gian đi bộ: thẻ tóm tắt lộ trình ở đáy màn hình điện thoại.

import { WalkTimeLabel } from "@/components/directions/walk-time-label";
import { Button } from "@/components/ui/button";

type DirectionsStepsProps = {
  /** null khi chưa có vị trí người dùng: chỉ hiện đoạn đi bộ nhà xe → tòa */
  rideMinutes: number | null;
  walkToParking: { minutes: number; meters: number } | null;
  walkToBuilding: { minutes: number; meters: number };
  directWalkFromUser: { minutes: number; meters: number } | null;
  buildingName: string | null;
  arriveBefore: string;
  onFinish: () => void;
};

export function DirectionsSteps({
  rideMinutes,
  walkToParking,
  walkToBuilding,
  directWalkFromUser,
  buildingName,
  arriveBefore,
  onFinish,
}: DirectionsStepsProps) {
  const destinationLabel = buildingName ? `Tòa ${buildingName}` : "điểm đích";

  return (
    <section className="flex flex-col gap-2 rounded-t-3xl bg-background p-4 pb-5 text-sm shadow-[0_-6px_24px_rgba(15,23,42,0.16)]">
      <div className="mx-auto mb-0.5 h-1.5 w-11 rounded-full bg-muted-foreground/30" />
      {rideMinutes !== null && walkToParking && (
        <div>
          Từ vị trí đang đứng đến nhà xe: đi xe{" "}
          <span className="font-medium">~{rideMinutes} phút</span> (
          {walkToParking.meters} m · đi bộ {walkToParking.minutes} phút)
        </div>
      )}
      {buildingName && (
        <div>
          Từ nhà xe đến {destinationLabel}:{" "}
          <WalkTimeLabel
            minutes={walkToBuilding.minutes}
            meters={walkToBuilding.meters}
          />
        </div>
      )}
      {directWalkFromUser && (
        <div className="rounded-xl bg-muted/70 px-3 py-2 text-xs text-muted-foreground">
          Đi bộ thẳng từ vị trí đang đứng đến {destinationLabel}:{" "}
          <span className="font-semibold text-foreground">
            {directWalkFromUser.minutes} phút · {directWalkFromUser.meters} m
          </span>
        </div>
      )}
      <div>
        Có mặt ở nhà xe trước{" "}
        <span className="font-semibold text-blue-700">{arriveBefore}</span>
      </div>
      <Button size="lg" variant="outline" className="mt-1" onClick={onFinish}>
        Kết thúc
      </Button>
    </section>
  );
}
