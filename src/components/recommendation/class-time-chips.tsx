// Chức năng 3 – Đề xuất theo tòa: chip chọn giờ vào lớp (3 giờ sắp tới).
// TODO: tự chọn sẵn giờ gần nhất (hiện page.tsx chọn giờ đầu tiên).

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type ClassTimeChipsProps = {
  times: string[];
  value: string;
  onChange: (time: string) => void;
};

export function ClassTimeChips({ times, value, onChange }: ClassTimeChipsProps) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="shrink-0 text-muted-foreground">Vào lớp:</span>
      <ToggleGroup
        variant="outline"
        size="sm"
        value={[value]}
        onValueChange={(next) => {
          // Không cho bỏ chọn hết: chỉ đổi khi có giá trị mới
          if (next.length > 0) onChange(String(next[0]));
        }}
      >
        {times.map((time) => (
          <ToggleGroupItem
            key={time}
            value={time}
            className="rounded-full bg-background aria-pressed:bg-blue-600 aria-pressed:text-white"
          >
            {time}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
