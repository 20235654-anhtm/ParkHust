// Chức năng 4 – Báo cáo sau khi để xe: thẻ hỏi 1 chạm (2 nút lớn + nút ✕ bỏ qua).
// Toast "Cảm ơn bạn đã báo cáo" (ReportThanksToast) do page.tsx gọi bằng sonner.

import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ReportPromptProps = {
  parkingName: string;
  onAnswer: (answer: "fast" | "slow") => void;
  onDismiss: () => void;
};

export function ReportPrompt({ parkingName, onAnswer, onDismiss }: ReportPromptProps) {
  return (
    <Card size="sm" className="shadow-md">
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="flex-1 font-medium">
            Lúc nãy vào {parkingName} thế nào?
          </span>
          <Button variant="ghost" size="icon-sm" aria-label="Bỏ qua" onClick={onDismiss}>
            <XIcon />
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button size="lg" variant="outline" onClick={() => onAnswer("fast")}>
            Vào nhanh
          </Button>
          <Button size="lg" variant="outline" onClick={() => onAnswer("slow")}>
            Phải chờ lâu
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
