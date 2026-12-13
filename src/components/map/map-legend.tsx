// Chức năng 1 – Bản đồ tổng quan: nút chú thích, bấm mới mở bảng 4 màu tình trạng.

import { InfoIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { PARKING_STATUS, STATUS_ORDER } from "@/lib/status";

export function MapLegend() {
  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="secondary" size="sm" className="shadow" />}
      >
        <InfoIcon />
        Chú thích
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-56">
        <ul className="flex flex-col gap-2">
          {STATUS_ORDER.map((status) => (
            <li key={status} className="flex items-center gap-2">
              <span
                className={cn("size-4 rounded", PARKING_STATUS[status].bg)}
              />
              <Badge className={PARKING_STATUS[status].badge}>
                {PARKING_STATUS[status].label}
              </Badge>
            </li>
          ))}
          <li className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-4 rounded border-2 border-dashed border-gray-800" />
            Viền nét đứt = số liệu dự đoán
          </li>
        </ul>
      </PopoverContent>
    </Popover>
  );
}
