// Dùng chung – ErrorState: lỗi (không lấy được vị trí, mất kết nối), màn 2.8.

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MESSAGES, type Locale } from "@/lib/i18n";

type ErrorStateProps = {
  title: string;
  description: string;
  locale?: Locale;
  onRetry: () => void;
  /** Có thì hiện thêm nút "Bỏ qua" */
  onSkip?: () => void;
};

export function ErrorState({
  title,
  description,
  locale = "vi",
  onRetry,
  onSkip,
}: ErrorStateProps) {
  const t = MESSAGES[locale].common;

  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="flex flex-col gap-2.5">
        <div className="text-lg font-bold">{title}</div>
        <p className="text-base text-muted-foreground">{description}</p>
        <div className="mt-1 flex gap-2">
          <Button
            variant="outline"
            className="text-base font-semibold"
            onClick={onRetry}
          >
            {t.retry}
          </Button>
          {onSkip && (
            <Button
              variant="ghost"
              className="text-base font-semibold"
              onClick={onSkip}
            >
              {t.skip}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
