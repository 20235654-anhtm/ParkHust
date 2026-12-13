// Chức năng 7 – Thời gian đi bộ: nút tròn bật định vị & bám theo vị trí trực tiếp khi di chuyển.

import { LocateFixedIcon, NavigationIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LocateButtonProps = {
  /** Đang bật watchPosition bám theo chuyển động thực tế */
  tracking?: boolean;
  /** Camera bản đồ đang tự trượt theo chấm xanh */
  following?: boolean;
  onClick: () => void;
};

export function LocateButton({
  tracking = false,
  following = false,
  onClick,
}: LocateButtonProps) {
  return (
    <Button
      variant="secondary"
      size="icon-lg"
      aria-label={
        tracking && following
          ? "Đang tự động đi theo vị trí của bạn"
          : "Về vị trí của tôi và bật theo dõi di chuyển"
      }
      title={
        tracking
          ? "Đang theo dõi GPS trực tiếp"
          : "Bật theo dõi vị trí trực tiếp"
      }
      className={cn(
        "rounded-full shadow-md transition-colors",
        tracking && following
          ? "bg-blue-600 text-white hover:bg-blue-700"
          : tracking
            ? "bg-white text-blue-600 ring-2 ring-blue-500/40"
            : "bg-white",
      )}
      onClick={onClick}
    >
      {tracking && following ? (
        <NavigationIcon className="fill-current" />
      ) : (
        <LocateFixedIcon />
      )}
    </Button>
  );
}
