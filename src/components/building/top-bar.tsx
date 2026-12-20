// Dùng chung – TopBar: thanh nổi trên cùng, hiện tòa đang chọn; chạm để mở BuildingPicker (2.6).

import type { ReactNode } from "react";
import { ChevronDownIcon, MenuIcon } from "lucide-react";

import { Input } from "@/components/ui/input";

type TopBarProps = {
  buildingName: string | null;
  isSaved: boolean;
  onOpenPicker: () => void;
  /** Nút menu bên trái (gắn bảng Test/Demo hoặc menu khác) */
  menuSlot?: ReactNode;
};

export function TopBar({
  buildingName,
  isSaved,
  onOpenPicker,
  menuSlot,
}: TopBarProps) {
  const text = buildingName
    ? `Đến tòa: ${buildingName}${isSaved ? " (đã lưu)" : ""}`
    : "";

  return (
    <div className="flex h-12 items-center gap-2 rounded-xl bg-background px-3 shadow-md ring-1 ring-foreground/10">
      {menuSlot ?? (
        <MenuIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <Input
        readOnly
        value={text}
        placeholder="Bạn học ở tòa nào?"
        aria-label="Chọn tòa học"
        onClick={onOpenPicker}
        className="h-9 flex-1 cursor-pointer border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
      />
      <ChevronDownIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </div>
  );
}
