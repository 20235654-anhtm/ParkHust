"use client";

// Chức năng 4 – Báo cáo sau khi để xe: thẻ nổi bật gồm 2 lượt câu hỏi (thời gian gửi xe → tình hình hàng chờ).
// Toast "Cảm ơn bạn đã báo cáo" (ReportThanksToast) do page.tsx gọi bằng sonner.

import { useState } from "react";
import { ClockIcon, MegaphoneIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MESSAGES, type Locale } from "@/lib/i18n";
import type { ReportQueueStatus } from "@/lib/services/parking-report";
import { getStatusLabel, PARKING_STATUS } from "@/lib/status";
import { cn } from "@/lib/utils";

type ReportPromptProps = {
  parkingName: string;
  locale?: Locale;
  onAnswer: (answer: ReportQueueStatus) => void;
  onDismiss: () => void;
};

const QUEUE_OPTIONS: {
  status: ReportQueueStatus;
  buttonClass: string;
}[] = [
  {
    status: "available",
    buttonClass: "border-green-300 hover:bg-green-200/70",
  },
  {
    status: "busy-soon",
    buttonClass: "border-yellow-300 hover:bg-yellow-200/70",
  },
  {
    status: "jammed",
    buttonClass: "border-red-300 hover:bg-red-200/70",
  },
];

export function ReportPrompt({
  parkingName,
  locale = "vi",
  onAnswer,
  onDismiss,
}: ReportPromptProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const t = MESSAGES[locale].report;

  return (
    <Card
      size="sm"
      className="gap-0 overflow-hidden border-2 border-blue-600 bg-white py-0 shadow-xl shadow-blue-950/20 ring-4 ring-blue-500/20"
    >
      <div className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2.5 text-white">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/20">
          {step === 1 ? (
            <ClockIcon className="size-4" aria-hidden="true" />
          ) : (
            <MegaphoneIcon className="size-4" aria-hidden="true" />
          )}
        </span>
        <span className="flex-1 truncate text-sm font-bold tracking-wide uppercase">
          {t.header(parkingName)}
        </span>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold tabular-nums">
          {step}/2
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t.dismiss}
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
              <p className="text-base font-bold text-gray-900">
                {t.q1(parkingName)}
              </p>
              <p className="text-sm text-muted-foreground">{t.q1Hint}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="lg"
                className="h-auto flex-col gap-0.5 bg-blue-600 py-2.5 text-white shadow-sm hover:bg-blue-700"
                onClick={() => setStep(2)}
              >
                <span className="text-base font-bold">{t.under5}</span>
                <span className="text-xs font-normal text-blue-100">
                  {t.under5Sub}
                </span>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-auto flex-col gap-0.5 border-gray-300 bg-white py-2.5 text-gray-800 hover:bg-gray-100"
                onClick={onDismiss}
              >
                <span className="text-base font-bold">{t.over5}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {t.over5Sub}
                </span>
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-0.5">
              <p className="text-base font-bold text-gray-900">
                {t.q2(parkingName)}
              </p>
              <p className="text-sm text-muted-foreground">{t.q2Hint}</p>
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
                    <span className="flex items-center gap-1.5 text-base font-bold">
                      <span
                        className={cn("size-2.5 shrink-0 rounded-full", statusStyle.bg)}
                        aria-hidden="true"
                      />
                      {getStatusLabel(option.status, locale)}
                    </span>
                    <span className="text-sm font-semibold opacity-90">
                      {t.ranges[option.status]}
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
