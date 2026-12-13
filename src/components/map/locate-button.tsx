// Chức năng 7 – Thời gian đi bộ: nút tròn đưa bản đồ về vị trí hiện tại.

import { LocateFixedIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

type LocateButtonProps = {
  onClick: () => void;
};

export function LocateButton({ onClick }: LocateButtonProps) {
  return (
    <Button
      variant="secondary"
      size="icon-lg"
      aria-label="Về vị trí của tôi"
      className="rounded-full shadow"
      onClick={onClick}
    >
      <LocateFixedIcon />
    </Button>
  );
}
