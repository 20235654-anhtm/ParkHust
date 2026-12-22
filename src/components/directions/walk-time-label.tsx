// Chức năng 7 – Thời gian đi bộ: nhãn số phút (và số mét) kèm icon, dùng trong card và thanh chỉ đường.

import { FootprintsIcon } from "lucide-react";

import { MESSAGES, type Locale } from "@/lib/i18n";

type WalkTimeLabelProps = {
  minutes: number;
  meters?: number;
  label?: string;
  locale?: Locale;
};

export function WalkTimeLabel({
  minutes,
  meters,
  label,
  locale = "vi",
}: WalkTimeLabelProps) {
  const common = MESSAGES[locale].common;
  const resolvedLabel = label ?? common.walk;

  return (
    <span className="inline-flex items-center gap-1">
      <FootprintsIcon className="size-4 shrink-0" />
      {resolvedLabel} {minutes} {common.minutes}
      {meters !== undefined && <span>· {meters} m</span>}
    </span>
  );
}
