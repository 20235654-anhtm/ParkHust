// Chức năng 6 – Chỉ đường: khung tóm tắt ở đáy màn chỉ đường (thay chỗ sheet đề xuất).
// TODO: danh sách từng bước (Drawer + list) – file thiết kế để "tùy chọn, có thể làm sau".

import { Button } from "@/components/ui/button";

type DirectionsStepsProps = {
  /** null khi chưa cho phép định vị: chỉ hiện đoạn đi bộ nhà xe → tòa */
  rideMinutes: number | null;
  walkMinutes: number;
  buildingName: string | null;
  arriveBefore: string;
  onFinish: () => void;
};

export function DirectionsSteps({
  rideMinutes,
  walkMinutes,
  buildingName,
  arriveBefore,
  onFinish,
}: DirectionsStepsProps) {
  return (
    <section className="flex flex-col gap-1.5 rounded-t-2xl bg-background p-4 text-sm shadow-[0_-4px_16px_rgba(0,0,0,0.12)] lg:h-full lg:rounded-none lg:shadow-none">
      {rideMinutes !== null && <div>Đến nhà xe: đi xe ~{rideMinutes} phút</div>}
      <div>
        Từ nhà xe đến {buildingName ?? "tòa học"}: đi bộ {walkMinutes} phút
      </div>
      <div>
        Có mặt ở nhà xe trước <span className="font-semibold">{arriveBefore}</span>
      </div>
      <Button size="lg" variant="outline" className="mt-2" onClick={onFinish}>
        Kết thúc
      </Button>
    </section>
  );
}
