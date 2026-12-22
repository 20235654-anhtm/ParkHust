// Dùng chung – Bảng chọn nhanh chế độ Demo cho buổi vấn đáp (Mặc định, Giờ cao điểm, Sau khi gửi xe).

import { MenuIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DEMO_SCREEN_STATES,
  type DemoScreenState,
} from "@/lib/demo-state";
import { cn } from "@/lib/utils";

type DemoSwitcherProps = {
  activeState: DemoScreenState;
  onSelectState: (next: DemoScreenState) => void;
};

export function DemoSwitcher({
  activeState,
  onSelectState,
}: DemoSwitcherProps) {
  const hasActiveOverride = activeState !== "default";

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Mở bảng chế độ demo"
            className="relative shrink-0 text-muted-foreground"
          />
        }
      >
        <MenuIcon className="size-5" />
        {hasActiveOverride && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 size-2 rounded-full bg-blue-600"
          />
        )}
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-84 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-base font-bold">Chế độ Demo</div>
          <Badge variant="outline" className="text-sm">
            Test
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Chọn kịch bản để chuyển nhanh trạng thái dữ liệu.
        </p>

        <div className="flex flex-col gap-2">
          {DEMO_SCREEN_STATES.map((item) => {
            const isSelected = item.id === activeState;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectState(item.id)}
                className={cn(
                  "flex cursor-pointer flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
                  isSelected
                    ? "border-blue-600 bg-blue-50 text-foreground ring-1 ring-blue-600"
                    : "border-border hover:bg-muted/60",
                )}
              >
                <span className="text-base font-bold">{item.label}</span>
                <span className="text-sm text-muted-foreground">
                  {item.description}
                </span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
