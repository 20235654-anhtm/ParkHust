// Chức năng 5 – Mức đông dự đoán: nhãn "Dự đoán", luôn đi kèm số liệu dự đoán.

import { Badge } from "@/components/ui/badge";
import { MESSAGES, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function PredictionBadge({
  className,
  locale = "vi",
}: {
  className?: string;
  locale?: Locale;
}) {
  return (
    <Badge variant="outline" className={cn("border-dashed", className)}>
      {MESSAGES[locale].common.prediction}
    </Badge>
  );
}
