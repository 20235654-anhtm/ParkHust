// Chức năng 7 – Thời gian đi bộ: nút tròn đưa bản đồ về vị trí hiện tại.

import { LocateFixedIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type LocateButtonProps = {
  active?: boolean;
  onClick: () => void;
};

export function LocateButton({ active = false, onClick }: LocateButtonProps) {
  return (
    <Button
      variant={active ? "default" : "secondary"}
      size="icon-lg"
      aria-label="Về vị trí của tôi"
      className={cn("rounded-full shadow", active && "bg-blue-600 text-white hover:bg-blue-700")}
      onClick={onClick}
    >
      <LocateFixedIcon />
    </Button>
  );
}
