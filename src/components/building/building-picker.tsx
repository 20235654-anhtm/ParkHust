"use client";

// Chức năng 3 – Đề xuất theo tòa: chọn và lưu tòa học theo nhóm (lưới 3 cột trong Drawer), màn 2.6.

import { useMemo, useState } from "react";
import { ChevronLeftIcon, SearchIcon, StarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

type BuildingOption = {
  id: string;
  name: string;
  subtitle?: string;
};

type BuildingPickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buildings: BuildingOption[];
  selectedId?: string | null;
  savedIds: string[];
  onSelect: (id: string) => void;
  onClearSelection?: () => void;
  onToggleSave: (id: string) => void;
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

function getDisplayName(building: BuildingOption): string {
  return building.id === "tqb" ? "Thư viện TQB" : building.name;
}

function matchesQuery(building: BuildingOption, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const haystack = normalizeText(
    `${building.name} ${getDisplayName(building)} ${building.subtitle ?? ""}`,
  );
  return haystack.includes(normalizedQuery);
}

function BuildingTile({
  building,
  isCurrent,
  isSaved,
  onSelect,
  onToggleSave,
}: {
  building: BuildingOption;
  isCurrent: boolean;
  isSaved: boolean;
  onSelect: () => void;
  onToggleSave: () => void;
}) {
  const displayName = getDisplayName(building);

  return (
    <div
      className={cn(
        "flex min-h-11 items-center rounded-xl border transition-colors",
        isCurrent
          ? "border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600"
          : "border-border bg-card text-foreground shadow-xs hover:bg-muted/60",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "flex min-w-0 flex-1 cursor-pointer items-center py-2 pr-1 pl-3 text-left text-base leading-tight",
          isCurrent ? "font-bold" : "font-semibold",
        )}
      >
        <span className="line-clamp-2">{displayName}</span>
      </button>
      <button
        type="button"
        aria-label={
          isSaved
            ? `Bỏ yêu thích ${displayName}`
            : `Thêm ${displayName} vào yêu thích`
        }
        aria-pressed={isSaved}
        onClick={onToggleSave}
        className="mr-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/5"
      >
        <StarIcon
          className={cn(
            "size-4",
            isSaved
              ? "fill-yellow-400 text-yellow-500"
              : "text-muted-foreground/50",
          )}
        />
      </button>
    </div>
  );
}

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
  const [query, setQuery] = useState("");
  const normalizedQuery = normalizeText(query);

  const sections = useMemo(() => {
    const filtered = buildings.filter((b) => matchesQuery(b, normalizedQuery));
    const saved = filtered.filter((b) => savedIds.includes(b.id));
    const blockC = filtered.filter((b) => /^c/i.test(b.id));
    const blockD = filtered.filter((b) => /^d/i.test(b.id));
    const others = filtered.filter((b) => !/^c/i.test(b.id) && !/^d/i.test(b.id));

    return [
      { key: "favorites", title: "Yêu thích", items: saved },
      { key: "block-c", title: "Dãy nhà C", items: blockC },
      { key: "block-d", title: "Dãy nhà D", items: blockD },
      { key: "others", title: "Khác", items: others },
    ].filter((section) => section.items.length > 0);
  }, [buildings, normalizedQuery, savedIds]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setQuery("");
    onOpenChange(nextOpen);
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerContent className="h-[85dvh]">
        <DrawerTitle className="sr-only">Chọn tòa học</DrawerTitle>
        <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col">
          <div className="flex items-center gap-1.5 border-b px-2 py-2.5">
            <DrawerClose
              render={<Button variant="ghost" size="icon" aria-label="Quay lại" />}
            >
              <ChevronLeftIcon />
            </DrawerClose>
            <InputGroup className="h-10 flex-1 rounded-lg border-input/30 bg-input/30 shadow-none!">
              <InputGroupAddon>
                <SearchIcon className="size-4.5 shrink-0 opacity-50" />
              </InputGroupAddon>
              <InputGroupInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tòa học (VD: D8, C7, TQB)..."
                aria-label="Tìm tòa học"
                className="text-base"
              />
            </InputGroup>
            {selectedId && onClearSelection && (
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 text-sm font-medium text-muted-foreground"
                onClick={onClearSelection}
              >
                Bỏ chọn
              </Button>
            )}
          </div>

          <div className="no-scrollbar flex-1 overflow-y-auto px-3 py-3">
            {sections.length === 0 ? (
              <p className="py-8 text-center text-base text-muted-foreground">
                Không tìm thấy tòa học phù hợp.
              </p>
            ) : (
              <div className="flex flex-col gap-5 pb-4">
                {sections.map((section) => (
                  <section key={section.key} className="flex flex-col gap-2">
                    <h3 className="px-0.5 text-sm font-bold tracking-wide text-muted-foreground uppercase">
                      {section.title}
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {section.items.map((b) => (
                        <BuildingTile
                          key={`${section.key}-${b.id}`}
                          building={b}
                          isCurrent={b.id === selectedId}
                          isSaved={savedIds.includes(b.id)}
                          onSelect={() => onSelect(b.id)}
                          onToggleSave={() => onToggleSave(b.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
