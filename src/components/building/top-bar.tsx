// Dùng chung – TopBar: thanh nổi trên cùng, hiện tòa đang chọn; chạm để mở BuildingPicker (2.6).

import type { ReactNode } from "react";
import { ChevronDownIcon, MapPinIcon, MenuIcon } from "lucide-react";

import { MESSAGES, type Locale } from "@/lib/i18n";

type TopBarProps = {
  buildingName: string | null;
  onOpenPicker: () => void;
  /** Nút menu bên trái (gắn bảng Demo) */
  menuSlot?: ReactNode;
  /** Nút bên phải (đổi ngôn ngữ) */
  rightSlot?: ReactNode;
  locale?: Locale;
};

export function TopBar({
  buildingName,
  onOpenPicker,
  menuSlot,
  rightSlot,
  locale = "vi",
}: TopBarProps) {
  const t = MESSAGES[locale].topBar;

  return (
    <div className="flex h-13 items-center gap-1.5 rounded-xl bg-background px-2.5 shadow-md ring-1 ring-blue-600/20">
      {menuSlot ?? (
        <MenuIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <button
        type="button"
        aria-label={buildingName ? t.ariaSelected(buildingName) : t.ariaPick}
        onClick={onOpenPicker}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-muted/60"
      >
        <MapPinIcon className="size-4.5 shrink-0 text-blue-600" aria-hidden="true" />
        {buildingName ? (
          <>
            <span className="truncate text-base font-medium text-muted-foreground">
              {t.toBuilding}
            </span>
            <span className="inline-flex shrink-0 items-center rounded-md bg-blue-600 px-2.5 py-0.5 text-base font-bold text-white shadow-xs">
              {buildingName}
            </span>
            <ChevronDownIcon
              className="ml-auto size-4.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </>
        ) : (
          <>
            <span className="truncate text-base font-medium text-muted-foreground">
              {t.placeholder}
            </span>
            <ChevronDownIcon
              className="ml-auto size-4.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </>
        )}
      </button>
      {rightSlot}
    </div>
  );
}
