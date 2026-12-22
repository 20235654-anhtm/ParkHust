// Chức năng 4 – Quản lý phiên gửi xe và điều kiện hiện thẻ báo cáo 1 chạm (5–20 phút sau khi chọn nhà xe).

export const REPORT_STORAGE_KEY = "parkhust:pendingReport";
export const REPORT_MIN_DELAY_MS = 5 * 60 * 1000;
export const REPORT_MAX_DELAY_MS = 20 * 60 * 1000;

export type ReportQueueStatus = "available" | "busy-soon" | "jammed";
export type ReportAnswer = ReportQueueStatus | "fast" | "slow";
export type PendingReportStatus = "pending" | "answered" | "dismissed";

export type PendingReportSession = {
  parkingId: string;
  chosenAt: number;
  status: PendingReportStatus;
};

export type PendingReportEvaluation = {
  visible: boolean;
  parkingId: string | null;
  remainingToShowMs: number | null;
  expired: boolean;
};

function isValidStatus(value: unknown): value is PendingReportStatus {
  return value === "pending" || value === "answered" || value === "dismissed";
}

export function readPendingReportSession(): PendingReportSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingReportSession> | null;
    if (
      !parsed ||
      typeof parsed.parkingId !== "string" ||
      !parsed.parkingId ||
      typeof parsed.chosenAt !== "number" ||
      !Number.isFinite(parsed.chosenAt) ||
      !isValidStatus(parsed.status)
    ) {
      return null;
    }
    return {
      parkingId: parsed.parkingId,
      chosenAt: parsed.chosenAt,
      status: parsed.status,
    };
  } catch {
    return null;
  }
}

function writePendingReportSession(session: PendingReportSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(REPORT_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

/** Ghi nhận nhà xe vừa được người dùng chọn đi tới để nhắc báo cáo sau 5–20 phút */
export function recordChosenParking(
  parkingId: string,
  now = Date.now(),
): PendingReportSession {
  const session: PendingReportSession = {
    parkingId,
    chosenAt: now,
    status: "pending",
  };
  writePendingReportSession(session);
  return session;
}

/** Giả lập đã chọn nhà xe cách đây `minutesAgo` phút (dùng cho bảng Test/Demo) */
export function simulateChosenParkingAgo(
  parkingId: string,
  minutesAgo = 10,
  now = Date.now(),
): PendingReportSession {
  return recordChosenParking(parkingId, now - minutesAgo * 60 * 1000);
}

/** Đánh dấu phiên hiện tại đã trả lời hoặc bỏ qua để không hỏi lại cho lần gửi xe đó */
export function markPendingReportStatus(
  status: Exclude<PendingReportStatus, "pending">,
): PendingReportSession | null {
  const current = readPendingReportSession();
  if (!current) return null;
  const updated: PendingReportSession = { ...current, status };
  writePendingReportSession(updated);
  return updated;
}

export function clearPendingReportSession(): void {
  writePendingReportSession(null);
}

/** Kiểm tra phiên gửi xe có nằm trong khung 5–20 phút để hiển thị ReportPrompt hay không */
export function evaluatePendingReport(
  session: PendingReportSession | null,
  now = Date.now(),
): PendingReportEvaluation {
  if (!session || session.status !== "pending") {
    return {
      visible: false,
      parkingId: null,
      remainingToShowMs: null,
      expired: false,
    };
  }

  const elapsed = now - session.chosenAt;
  if (elapsed < 0) {
    return {
      visible: false,
      parkingId: null,
      remainingToShowMs: null,
      expired: false,
    };
  }

  if (elapsed > REPORT_MAX_DELAY_MS) {
    return {
      visible: false,
      parkingId: null,
      remainingToShowMs: null,
      expired: true,
    };
  }

  if (elapsed < REPORT_MIN_DELAY_MS) {
    return {
      visible: false,
      parkingId: session.parkingId,
      remainingToShowMs: REPORT_MIN_DELAY_MS - elapsed,
      expired: false,
    };
  }

  return {
    visible: true,
    parkingId: session.parkingId,
    remainingToShowMs: null,
    expired: false,
  };
}
