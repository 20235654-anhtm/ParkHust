// Chức năng 7 – Thời gian đi bộ: nhãn số phút (và số mét) kèm icon, dùng trong card và thanh chỉ đường.

import { FootprintsIcon } from "lucide-react";

type WalkTimeLabelProps = {
  minutes: number;
  meters?: number;
  label?: string;
};

export function WalkTimeLabel({
  minutes,
  meters,
  label = "Đi bộ",
}: WalkTimeLabelProps) {
  return (
    <span className="inline-flex items-center gap-1">
      <FootprintsIcon className="size-3.5 shrink-0" />
      {label} {minutes} phút
      {meters !== undefined && <span>· {meters} m</span>}
    </span>
  );
}
