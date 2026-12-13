// Chức năng 3 – Đề xuất theo tòa: chọn và lưu tòa học (Command trong Drawer), màn 2.6.

import { ChevronLeftIcon, StarIcon } from "lucide-react";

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
  buildings: { id: string; name: string }[];
  savedIds: string[];
  onSelect: (id: string) => void;
  onToggleSave: (id: string) => void;
};

export function BuildingPicker({
  open,
  onOpenChange,
  buildings,
  savedIds,
  onSelect,
  onToggleSave,
}: BuildingPickerProps) {
  const saved = buildings.filter((b) => savedIds.includes(b.id));

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-[80dvh] sm:mx-auto sm:max-h-[720px] sm:max-w-[396px] sm:rounded-t-3xl">
        <DrawerTitle className="sr-only">Chọn tòa học</DrawerTitle>
        <Command className="rounded-none!">
          <div className="flex items-center gap-1 p-2">
            <DrawerClose
              render={<Button variant="ghost" size="icon" aria-label="Quay lại" />}
            >
              <ChevronLeftIcon />
            </DrawerClose>
            <div className="flex-1">
              <CommandInput placeholder="Tìm tòa học..." />
            </div>
          </div>
          <CommandList className="max-h-none flex-1">
            <CommandEmpty>Không tìm thấy tòa.</CommandEmpty>

            {saved.length > 0 && (
              <CommandGroup heading="ĐÃ LƯU">
                {saved.map((b) => (
                  <CommandItem
                    key={`saved-${b.id}`}
                    value={`saved-${b.name}`}
                    onSelect={() => onSelect(b.id)}
                  >
                    <StarIcon className="fill-yellow-400 text-yellow-500" />
                    {b.name}
                    <span className="ml-auto text-xs text-blue-700">chọn</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            <CommandGroup heading="TẤT CẢ TÒA">
              {buildings.map((b) => {
                const isSaved = savedIds.includes(b.id);
                return (
                  <CommandItem
                    key={b.id}
                    value={b.name}
                    onSelect={() => onSelect(b.id)}
                  >
                    <span className="size-2 rounded-full bg-muted-foreground/40" />
                    {b.name}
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
