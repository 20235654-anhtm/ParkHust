// Chức năng 3 – Đề xuất theo tòa: chọn và lưu tòa học (Command trong Drawer), màn 2.6.

import { CheckIcon, ChevronLeftIcon, StarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

type BuildingPickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buildings: { id: string; name: string; subtitle?: string }[];
  selectedId?: string | null;
  savedIds: string[];
  onSelect: (id: string) => void;
  onClearSelection?: () => void;
  onToggleSave: (id: string) => void;
};

export function BuildingPicker({
  open,
  onOpenChange,
  buildings,
  selectedId = null,
  savedIds,
  onSelect,
  onClearSelection,
  onToggleSave,
}: BuildingPickerProps) {
  const saved = buildings.filter((b) => savedIds.includes(b.id));

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-[85dvh]">
        <DrawerTitle className="sr-only">Chọn tòa học</DrawerTitle>
        <Command className="rounded-none!">
          <div className="flex items-center gap-1 p-2">
            <DrawerClose
              render={<Button variant="ghost" size="icon" aria-label="Quay lại" />}
            >
              <ChevronLeftIcon />
            </DrawerClose>
            <div className="flex-1">
              <CommandInput placeholder="Tìm tòa học (VD: D8, C7, Nhà thi đấu)..." />
            </div>
            {selectedId && onClearSelection && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={onClearSelection}
              >
                Bỏ chọn
              </Button>
            )}
          </div>
          <CommandList className="max-h-none flex-1">
            <CommandEmpty>Không tìm thấy tòa học phù hợp.</CommandEmpty>

            {saved.length > 0 && (
              <CommandGroup heading="ĐÃ LƯU">
                {saved.map((b) => {
                  const isCurrent = b.id === selectedId;
                  return (
                    <CommandItem
                      key={`saved-${b.id}`}
                      value={`saved ${b.name} ${b.subtitle ?? ""}`}
                      onSelect={() => onSelect(b.id)}
                    >
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Bỏ lưu ${b.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSave(b.id);
                        }}
                      >
                        <StarIcon className="fill-yellow-400 text-yellow-500" />
                      </Button>
                      <div className="flex flex-col">
                        <span className="font-medium">{b.name}</span>
                        {b.subtitle && (
                          <span className="text-xs text-muted-foreground">
                            {b.subtitle}
                          </span>
                        )}
                      </div>
                      <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                        {isCurrent ? (
                          <>
                            <CheckIcon className="size-3.5" />
                            đang chọn
                          </>
                        ) : (
                          "chọn"
                        )}
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}

            <CommandGroup heading="TẤT CẢ TÒA">
              {buildings.map((b) => {
                const isSaved = savedIds.includes(b.id);
                const isCurrent = b.id === selectedId;
                return (
                  <CommandItem
                    key={b.id}
                    value={`${b.name} ${b.subtitle ?? ""}`}
                    onSelect={() => onSelect(b.id)}
                  >
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        isCurrent ? "bg-blue-600" : "bg-muted-foreground/40",
                      )}
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className={cn(isCurrent && "font-semibold text-blue-700")}>
                        {b.name}
                      </span>
                      {b.subtitle && (
                        <span className="text-xs text-muted-foreground">
                          {b.subtitle}
                        </span>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="ml-auto"
                      aria-label={isSaved ? `Bỏ lưu ${b.name}` : `Lưu ${b.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSave(b.id);
                      }}
                    >
                      <StarIcon
                        className={cn(isSaved && "fill-yellow-400 text-yellow-500")}
                      />
                    </Button>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </DrawerContent>
    </Drawer>
  );
}
