"use client";

// Chức năng 4 – Báo cáo sau khi để xe: thẻ nổi bật gồm 2 lượt câu hỏi (thời gian gửi xe → tình hình hàng chờ).
// Toast "Cảm ơn bạn đã báo cáo" (ReportThanksToast) do page.tsx gọi bằng sonner.

import { useState } from "react";
import { ClockIcon, MegaphoneIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ReportQueueStatus } from "@/lib/services/parking-report";
import { PARKING_STATUS } from "@/lib/status";
import { cn } from "@/lib/utils";

type ReportPromptProps = {
  parkingName: string;
  onAnswer: (answer: ReportQueueStatus) => void;
  onDismiss: () => void;
};

const QUEUE_OPTIONS: {
  status: ReportQueueStatus;
  range: string;
  buttonClass: string;
}[] = [
  {
    status: "available",
    range: "< 4 xe",
    buttonClass: "border-green-300 hover:bg-green-200/70",
  },
  {
    status: "busy-soon",
    range: "4–10 xe",
    buttonClass: "border-yellow-300 hover:bg-yellow-200/70",
  },
  {
    status: "jammed",
    range: "> 10 xe",
    buttonClass: "border-red-300 hover:bg-red-200/70",
  },
];

export function ReportPrompt({
  parkingName,
  onAnswer,
  onDismiss,
}: ReportPromptProps) {
  const [step, setStep] = useState<1 | 2>(1);

  return (
    <Card
      size="sm"
      className="gap-0 overflow-hidden border-2 border-blue-600 bg-white py-0 shadow-xl shadow-blue-950/20 ring-4 ring-blue-500/20"
    >
      <div className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-white">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/20">
          {step === 1 ? (
            <ClockIcon className="size-3.5" aria-hidden="true" />
          ) : (
            <MegaphoneIcon className="size-3.5" aria-hidden="true" />
          )}
        </span>
        <span className="flex-1 truncate text-xs font-semibold tracking-wide uppercase">
          Báo cáo nhanh · {parkingName}
        </span>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
          {step}/2
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Bỏ qua"
          className="text-white/85 hover:bg-white/20 hover:text-white"
          onClick={onDismiss}
        >
          <XIcon />
        </Button>
      </div>

      <CardContent className="flex flex-col gap-3 bg-gradient-to-b from-blue-50/70 to-white p-3.5">
        {step === 1 ? (
          <>
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold text-gray-900">
                Bạn vừa để xe ở {parkingName} lúc nào?
              </p>
              <p className="text-xs text-muted-foreground">
                Giúp sinh viên khác biết hàng chờ thực tế ngay lúc này.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="lg"
                className="h-auto flex-col gap-0.5 bg-blue-600 py-2.5 text-white shadow-sm hover:bg-blue-700"
                onClick={() => setStep(2)}
              >
                <span className="text-sm font-semibold">Dưới 5 phút trước</span>
                <span className="text-[11px] font-normal text-blue-100">
                  Mới gửi xe xong
                </span>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-auto flex-col gap-0.5 border-gray-300 bg-white py-2.5 text-gray-800 hover:bg-gray-100"
                onClick={onDismiss}
              >
                <span className="text-sm font-semibold">Trên 5 phút trước</span>
                <span className="text-[11px] font-normal text-muted-foreground">
                  Để xe lâu rồi
                </span>
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold text-gray-900">
                Hàng chờ quẹt thẻ vào {parkingName} hiện tại thế nào?
              </p>
              <p className="text-xs text-muted-foreground">
                Chọn theo số lượng xe đang chờ ở cổng vào.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {QUEUE_OPTIONS.map((option) => {
                const statusStyle = PARKING_STATUS[option.status];
                return (
                  <button
                    key={option.status}
                    type="button"
                    onClick={() => onAnswer(option.status)}
                    className={cn(
                      "flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border px-2 py-2.5 text-center transition-colors",
                      statusStyle.badge,
                      option.buttonClass,
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-bold">
                      <span
                        className={cn("size-2 shrink-0 rounded-full", statusStyle.bg)}
                        aria-hidden="true"
                      />
                      {statusStyle.label}
                    </span>
                    <span className="text-xs font-medium opacity-85">
                      {option.range}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
