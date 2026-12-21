// Chức năng 3 – Đề xuất theo tòa: chip chọn giờ vào lớp (giờ ngay trước, ngay sau lúc này, hoặc tự nhập).

"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

type ClassTime = { key: string; time: string; note: string };

type ClassTimeChipsProps = {
  options: ClassTime[];
  value: string;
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
  const customSelected = custom?.key === value;

  function submitCustomTime(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onCustomTime(String(new FormData(e.currentTarget).get("time")));
    setOpen(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="shrink-0 text-muted-foreground">Vào lớp:</span>
      <ToggleGroup
        variant="outline"
        size="sm"
        value={[value]}
        onValueChange={(next) => {
          // Không cho bỏ chọn hết: bấm lại chip đang chọn thì vẫn giữ chip đó
          onChange(next.length > 0 ? String(next[0]) : value);
        }}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.key}
            value={option.key}
            className="rounded-full bg-background aria-pressed:bg-blue-600 aria-pressed:text-white"
          >
            {option.time} · {option.note}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "rounded-full",
                customSelected &&
                  "bg-blue-600 text-white hover:bg-blue-600 hover:text-white aria-expanded:bg-blue-600 aria-expanded:text-white",
              )}
            />
          }
        >
          {custom ? `${custom.time} · ${custom.note}` : "Giờ khác"}
        </PopoverTrigger>
        <PopoverContent className="w-56" align="start">
          <form onSubmit={submitCustomTime} className="flex flex-col gap-2">
            <label htmlFor="custom-class-time">Nhập giờ vào lớp</label>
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
