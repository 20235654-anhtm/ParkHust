// Chức năng 5 – Mức đông dự đoán: nhãn "Dự đoán", luôn đi kèm số liệu dự đoán.

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function PredictionBadge({ className }: { className?: string }) {
  return (
    <Badge variant="outline" className={cn("border-dashed", className)}>
      Dự đoán
    </Badge>
  );
}
