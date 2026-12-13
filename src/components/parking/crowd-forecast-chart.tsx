// Chức năng 5 – Mức đông dự đoán: biểu đồ cột mức đông theo giờ hôm nay.
// Dựng tạm bằng div có chiều cao theo %.
// TODO: thay bằng shadcn Chart (Recharts) khi được phép cài.

import { PredictionBadge } from "@/components/parking/prediction-badge";
import { cn } from "@/lib/utils";

type CrowdForecastChartProps = {
  dayLabel: string;
  isPrediction: boolean;
  currentHour: number;
  /** level: mức đông 0–100 (%) */
  hours: { hour: number; level: number }[];
};

export function CrowdForecastChart({
  dayLabel,
  isPrediction,
  currentHour,
  hours,
}: CrowdForecastChartProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm font-medium">
        Mức đông hôm nay ({dayLabel})
        {isPrediction && <PredictionBadge />}
      </div>

      <div className="flex h-28 items-end gap-1.5 border-b border-l px-1">
        {hours.map((h) => (
          <div
            key={h.hour}
            className={cn(
              "flex-1 rounded-t",
              h.hour === currentHour ? "bg-blue-600" : "bg-blue-200",
            )}
            style={{ height: `${h.level}%` }}
            title={`${h.hour}h: ${h.level}%`}
          />
        ))}
      </div>

      <div className="flex gap-1.5 px-1 text-[10px] text-muted-foreground">
        {hours.map((h) => (
          <div
            key={h.hour}
            className={cn(
              "flex-1 text-center",
              h.hour === currentHour && "font-semibold text-blue-700",
            )}
          >
            {h.hour}h
            {h.hour === currentHour && <div>bây giờ</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
