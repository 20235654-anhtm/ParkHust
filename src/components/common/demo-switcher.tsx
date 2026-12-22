// Dùng chung – Bảng chọn nhanh trạng thái test (màn 2.8, dự đoán và nhắc báo cáo sau gửi xe).

import { ClockIcon, MenuIcon, RotateCcwIcon, SparklesIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  DEMO_SCREEN_STATES,
  type DemoScreenState,
} from "@/lib/demo-state";
import { cn } from "@/lib/utils";

type DemoSwitcherProps = {
  activeState: DemoScreenState;
  forcePrediction: boolean;
  reportVisible: boolean;
  onSelectState: (next: DemoScreenState) => void;
  onTogglePrediction: () => void;
  onSimulateReport: () => void;
  onReset: () => void;
};

export function DemoSwitcher({
  activeState,
  forcePrediction,
  reportVisible,
  onSelectState,
  onTogglePrediction,
  onSimulateReport,
  onReset,
}: DemoSwitcherProps) {
  const hasActiveOverride = activeState !== "normal" || forcePrediction;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Mở bảng chuyển trạng thái test"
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
          <div className="text-base font-bold">Chế độ Test trạng thái</div>
          <Badge variant="outline" className="text-sm">Demo</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Chọn trạng thái để chuyển ngay giao diện về tình huống tương ứng.
        </p>

        <div className="flex flex-col gap-1.5">
          {DEMO_SCREEN_STATES.map((item) => {
            const isSelected = item.id === activeState;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectState(item.id)}
                className={cn(
                  "flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors",
                  isSelected
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border hover:bg-muted/60",
                )}
              >
                <span className="text-sm font-semibold">{item.label}</span>
                <span className="text-xs text-muted-foreground">
                  {item.description}
                </span>
              </button>
            );
          })}
        </div>

        <Separator />

        <div className="flex flex-col gap-1.5">
          <Button
            size="sm"
            variant={forcePrediction ? "default" : "outline"}
            onClick={onTogglePrediction}
            className="justify-start text-sm"
          >
            <SparklesIcon className="size-4" />
            Ép chế độ Dự đoán: {forcePrediction ? "Đang bật" : "Tắt"}
          </Button>
          <Button
            size="sm"
            variant={reportVisible ? "secondary" : "outline"}
            onClick={onSimulateReport}
            className="justify-start text-sm"
          >
            <ClockIcon className="size-4" />
            Giả lập mở lại web sau 10 phút gửi xe
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onReset}
            className="justify-start text-sm text-muted-foreground"
          >
            <RotateCcwIcon className="size-4" />
            Đặt lại mặc định
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
