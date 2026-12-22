// Dùng chung – Nút chuyển đổi ngôn ngữ giữa Tiếng Việt (mặc định), Tiếng Nhật và Tiếng Anh.

import { CheckIcon, GlobeIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { LOCALE_OPTIONS, MESSAGES, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type LanguageSwitcherProps = {
  locale: Locale;
  onChange: (next: Locale) => void;
};

export function LanguageSwitcher({ locale, onChange }: LanguageSwitcherProps) {
  const current =
    LOCALE_OPTIONS.find((item) => item.id === locale) ?? LOCALE_OPTIONS[0];
  const t = MESSAGES[locale].language;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={t.buttonAria}
            className="h-8 shrink-0 gap-1 rounded-lg px-2 text-sm font-bold text-foreground hover:bg-muted/80"
          />
        }
      >
        <GlobeIcon className="size-4 text-blue-600" aria-hidden="true" />
        <span>{current.shortLabel}</span>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-44 p-1.5">
        <div className="px-2 py-1 text-xs font-semibold text-muted-foreground uppercase">
          {t.title}
        </div>
        <div className="flex flex-col gap-0.5">
          {LOCALE_OPTIONS.map((item) => {
            const active = item.id === locale;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                  active
                    ? "bg-blue-50 font-bold text-blue-700"
                    : "font-medium text-foreground hover:bg-muted/60",
                )}
              >
                <span className="w-6 text-xs font-bold text-muted-foreground">
                  {item.shortLabel}
                </span>
                <span className="flex-1">{item.nativeName}</span>
                {active && <CheckIcon className="size-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
