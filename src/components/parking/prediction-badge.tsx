// Chức năng 5 – Mức đông dự đoán: nhãn "Dự đoán", luôn đi kèm số liệu dự đoán.

import { Badge } from "@/components/ui/badge";

export function PredictionBadge() {
  return (
    <Badge variant="outline" className="border-dashed">
      Dự đoán
    </Badge>
  );
}
