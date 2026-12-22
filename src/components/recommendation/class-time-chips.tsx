// Chức năng 3 – Đề xuất theo tòa: chip chọn giờ vào lớp hôm nay (ngay trước, ngay sau lúc này) và nút đồng hồ để tự nhập.

"use client";

import { useState, type FormEvent } from "react";
import { ClockIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

type ClassTime = { key: string; time: string; started: boolean };

type ClassTimeChipsProps = {
  /** Rỗng khi đã hết giờ học hoặc là ngày nghỉ */
  options: ClassTime[];
  value: string | null;
  onChange: (key: string) => void;
  /** Giờ người dùng đã tự nhập, null nếu chưa nhập */
  custom: ClassTime | null;
  /** Nhận giờ dạng HH:mm */
  onCustomTime: (time: string) => void;
};

export function ClassTimeChips({
  options,
  value,
  onChange,
  custom,
  onCustomTime,
}: ClassTimeChipsProps) {
  const [open, setOpen] = useState(false);
  const customSelected = custom !== null && custom.key === value;

  function submitCustomTime(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onCustomTime(String(new FormData(e.currentTarget).get("time")));
    setOpen(false);
  }

  return (
    <div className="flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span className="text-muted-foreground">
        {options.length > 0 || custom ? "Vào lớp:" : "Hôm nay hết giờ học"}
      </span>
      {options.length > 0 && (
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={1.5}
          value={value ? [value] : []}
          onValueChange={(next) => {
            // Không cho bỏ chọn hết: bấm lại chip đang chọn thì vẫn giữ chip đó
            const key = next.length > 0 ? String(next[0]) : value;
            if (key) onChange(key);
          }}
        >
          {options.map((option) => (
            <ToggleGroupItem
              key={option.key}
              value={option.key}
              className="rounded-full bg-background aria-pressed:bg-blue-600 aria-pressed:text-white"
            >
              {option.time}
              {option.started && " · đã vào"}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size={custom ? "sm" : "icon-sm"}
              aria-label={custom ? `Giờ tự nhập ${custom.time}, bấm để đổi` : "Nhập giờ khác"}
              title="Nhập giờ khác"
              className={cn(
                "rounded-full",
                customSelected &&
                  "bg-blue-600 text-white hover:bg-blue-600 hover:text-white aria-expanded:bg-blue-600 aria-expanded:text-white",
              )}
            />
          }
        >
          <ClockIcon />
          {custom?.time}
        </PopoverTrigger>
        <PopoverContent className="w-56" align="end">
          <form onSubmit={submitCustomTime} className="flex flex-col gap-2">
            <label htmlFor="custom-class-time">Nhập giờ vào lớp hôm nay</label>
            <div className="flex gap-2">
              <Input
                id="custom-class-time"
                name="time"
                type="time"
                required
                defaultValue={custom?.time}
              />
              <Button type="submit">Chọn</Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}
