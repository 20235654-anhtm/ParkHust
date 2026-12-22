// Chức năng 2, 4, 5 – Tính lưu lượng xe vào trong 120 giây gần nhất và tổng hợp tình hình hàng chờ (5 phút gần nhất).

import type { ParkingLotId } from "@/lib/contracts/campus";
import type { ReportAnswer } from "@/lib/services/parking-report";
import type { ParkingStatus } from "@/lib/status";
import type {
  ParkingQueueReportCountsDto,
  ParkingQueueSummaryDto,
  QueueLevel,
} from "@/types/parking";

export const REPORT_WINDOW_MS = 5 * 60 * 1000;
export const INFLOW_WINDOW_MS = 120 * 1000;

export const MOCK_INFLOW_LAST_2_MIN: Record<ParkingLotId, number> = {
  c5: 2,
  c7: 3,
  b1: 4,
  b6: 1,
  b13: 0,
  "d3-d5": 7,
  "d4-6-8": 4,
  "d7-d9": 2,
};

type MemoryReportEntry = {
  sessionId: string;
  parkingId: string;
  status: QueueLevel;
  reportedAt: number;
};

type MemorySwipeEntry = {
  parkingId: string;
  direction: "in" | "out";
  occurredAt: number;
};

type GlobalQueueStore = {
  reports: MemoryReportEntry[];
  swipesIn: MemorySwipeEntry[];
  lastSwipeByParking: Record<string, number>;
  demoSeeded: boolean;
};

function getGlobalQueueStore(): GlobalQueueStore {
  const g = globalThis as typeof globalThis & {
    __parkhustQueueStore?: GlobalQueueStore;
  };
  if (!g.__parkhustQueueStore) {
    g.__parkhustQueueStore = {
      reports: [],
      swipesIn: [],
      lastSwipeByParking: {},
      demoSeeded: false,
    };
  }
  return g.__parkhustQueueStore;
}

/** Gen tạm một vài báo cáo mẫu cho nhà xe D7 – D9 để kiểm tra hiển thị */
function ensureDemoReportsSeeded(nowMs: number): void {
  const store = getGlobalQueueStore();
  if (store.demoSeeded) return;
  store.demoSeeded = true;
  store.reports.push(
    {
      sessionId: "demo-d9-1",
      parkingId: "d7-d9",
      status: "available",
      reportedAt: nowMs - 4 * 60_000,
    },
    {
      sessionId: "demo-d9-2",
      parkingId: "d7-d9",
      status: "jammed",
      reportedAt: nowMs - 3 * 60_000,
    },
    {
      sessionId: "demo-d9-3",
      parkingId: "d7-d9",
      status: "busy-soon",
      reportedAt: nowMs - 2 * 60_000 - 20_000,
    },
    {
      sessionId: "demo-d9-4",
      parkingId: "d7-d9",
      status: "jammed",
      reportedAt: nowMs - 2 * 60_000,
    },
    {
      sessionId: "demo-d9-5",
      parkingId: "d7-d9",
      status: "busy-soon",
      reportedAt: nowMs - 1 * 60_000,
    },
  );
}

export function mapReportAnswerToQueueLevel(answer: ReportAnswer): QueueLevel {
  if (answer === "available" || answer === "fast") return "available";
  if (answer === "jammed" || answer === "slow") return "jammed";
  return "busy-soon";
}

/** Ghi nhớ báo cáo hàng chờ ở server để giữ chi tiết Đông/Tắc trong cửa sổ 5 phút */
export function recordQueueReportInMemory(params: {
  sessionId: string;
  parkingId: string;
  status: QueueLevel;
  reportedAt?: number;
}): void {
  const nowMs = params.reportedAt ?? Date.now();
  const store = getGlobalQueueStore();
  const cutoff = nowMs - REPORT_WINDOW_MS;
  store.reports = store.reports.filter((r) => r.reportedAt >= cutoff);
  store.reports.push({
    sessionId: params.sessionId,
    parkingId: params.parkingId,
    status: params.status,
    reportedAt: nowMs,
  });
}

export function getMemoryQueueReports(
  parkingId: string,
  nowMs = Date.now(),
): MemoryReportEntry[] {
  ensureDemoReportsSeeded(nowMs);
  const cutoff = nowMs - REPORT_WINDOW_MS;
  const store = getGlobalQueueStore();
  store.reports = store.reports.filter((r) => r.reportedAt >= cutoff);
  return store.reports.filter(
    (r) => r.parkingId === parkingId && r.reportedAt <= nowMs,
  );
}

/** Chỉ đọc báo cáo thực người dùng gửi từ mốc sinceMs trở đi (không trộn seed mẫu chế độ mặc định) */
export function getMemoryQueueReportsSince(
  parkingId: string,
  sinceMs: number,
  nowMs = Date.now(),
): MemoryReportEntry[] {
  const store = getGlobalQueueStore();
  const minTs = Math.max(sinceMs, nowMs - REPORT_WINDOW_MS);
  return store.reports.filter(
    (r) =>
      r.parkingId === parkingId &&
      r.reportedAt >= minTs &&
      r.reportedAt <= nowMs &&
      !r.sessionId.startsWith("demo-d9-"),
  );
}

/** Ghi nhớ lượt quẹt thẻ trong 5 phút gần nhất (fallback khi chưa nối Supabase) */
export function recordSwipeInMemory(
  parkingId: string,
  occurredAt = Date.now(),
  direction: "in" | "out" = "in",
): void {
  const store = getGlobalQueueStore();
  const cutoff = occurredAt - REPORT_WINDOW_MS;
  store.swipesIn = store.swipesIn.filter((s) => s.occurredAt >= cutoff);
  store.swipesIn.push({ parkingId, direction, occurredAt });
  if (direction === "in") {
    store.lastSwipeByParking[parkingId] = Math.max(
      store.lastSwipeByParking[parkingId] ?? 0,
      occurredAt,
    );
  }
}

export function getMemoryLastSwipeAt(parkingId: string): number | null {
  const store = getGlobalQueueStore();
  const ts = store.lastSwipeByParking[parkingId];
  return ts && ts > 0 ? ts : null;
}

export function formatCapacityUpdatedLabel(
  lastObservedIsoOrMs: string | number | null,
  fallbackClockHhmm?: string,
  nowMs = Date.now(),
): string {
  const ts =
    typeof lastObservedIsoOrMs === "number"
      ? lastObservedIsoOrMs
      : lastObservedIsoOrMs
        ? Date.parse(lastObservedIsoOrMs)
        : NaN;

  if (!Number.isFinite(ts) || ts <= 0) {
    return fallbackClockHhmm ? `Cập nhật lúc ${fallbackClockHhmm}` : "Cập nhật gần đây";
  }

  const minutesAgo = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (minutesAgo < 1) return "Cập nhật dưới 1 phút trước";
  if (minutesAgo < 60) return `Cập nhật ${minutesAgo} phút trước`;
  const hoursAgo = Math.floor(minutesAgo / 60);
  if (hoursAgo < 24) return `Cập nhật ${hoursAgo} giờ trước`;
  return "Cập nhật hơn 1 ngày trước";
}

export function getMemoryInflowLast2Min(
  parkingId: string,
  nowMs = Date.now(),
): number | null {
  const minTs = nowMs - INFLOW_WINDOW_MS;
  const store = getGlobalQueueStore();
  const count = store.swipesIn.filter(
    (s) =>
      s.parkingId === parkingId &&
      s.direction === "in" &&
      s.occurredAt >= minTs &&
      s.occurredAt <= nowMs,
  ).length;
  return count > 0 ? count : null;
}

export function getMemorySwipeDeltaSince(
  parkingId: string,
  sinceMs: number,
  nowMs = Date.now(),
): {
  inCount: number;
  outCount: number;
  inCountLast2Min: number;
  latestSwipeMs: number | null;
} {
  const store = getGlobalQueueStore();
  const minInflowTs = Math.max(sinceMs, nowMs - INFLOW_WINDOW_MS);
  let inCount = 0;
  let outCount = 0;
  let inCountLast2Min = 0;
  let latestSwipeMs: number | null = null;

  for (const s of store.swipesIn) {
    if (s.parkingId !== parkingId || s.occurredAt < sinceMs || s.occurredAt > nowMs) {
      continue;
    }
    if (s.direction === "in") {
      inCount += 1;
      if (s.occurredAt >= minInflowTs) {
        inCountLast2Min += 1;
      }
      if (latestSwipeMs === null || s.occurredAt > latestSwipeMs) {
        latestSwipeMs = s.occurredAt;
      }
    } else {
      outCount += 1;
    }
  }

  return { inCount, outCount, inCountLast2Min, latestSwipeMs };
}

/** Dự đoán tình trạng hàng chờ theo số xe vào trong 2 phút: >5 Tắc, 3–5 Đông, <3 Thoáng */
export function predictQueueStatusFromInflow(
  inflowLast2Min: number,
): QueueLevel {
  if (inflowLast2Min > 5) return "jammed";
  if (inflowLast2Min >= 3) return "busy-soon";
  return "available";
}

export function formatMinutesAgoLabel(
  reportedAtMs: number,
  nowMs = Date.now(),
): { minutesAgo: number; timeLabel: string } {
  const minutesAgo = Math.max(
    0,
    Math.floor((nowMs - reportedAtMs) / 60_000),
  );
  return {
    minutesAgo,
    timeLabel:
      minutesAgo < 1 ? "dưới 1 phút trước" : `${minutesAgo} phút trước`,
  };
}

/**
 * Tổng hợp tình hình hàng chờ trong 5 phút gần nhất:
 * - Có báo cáo: chọn trạng thái nhiều lượt nhất; nếu bằng nhau chọn trạng thái gần nhất.
 * - Không có báo cáo trong 5 phút: dự đoán theo lưu lượng xe vào 2 phút gần nhất, gắn isPrediction = true.
 */
export function computeQueueSummary(params: {
  reports: { status: QueueLevel; reportedAt: number }[];
  inflowLast2Min: number;
  nowMs?: number;
}): ParkingQueueSummaryDto {
  const nowMs = params.nowMs ?? Date.now();
  const windowStart = nowMs - REPORT_WINDOW_MS;

  const recent = params.reports
    .filter((r) => r.reportedAt >= windowStart && r.reportedAt <= nowMs)
    .sort((a, b) => b.reportedAt - a.reportedAt);

  const counts: ParkingQueueReportCountsDto = {
    available: 0,
    "busy-soon": 0,
    jammed: 0,
  };
  const latestByStatus: Record<QueueLevel, number> = {
    available: -1,
    "busy-soon": -1,
    jammed: -1,
  };

  for (const item of recent) {
    counts[item.status] += 1;
    if (item.reportedAt > latestByStatus[item.status]) {
      latestByStatus[item.status] = item.reportedAt;
    }
  }

  if (recent.length === 0) {
    return {
      status: predictQueueStatusFromInflow(params.inflowLast2Min),
      isPrediction: true,
      totalReports: 0,
      counts,
      latestReport: null,
    };
  }

  const levels: QueueLevel[] = ["jammed", "busy-soon", "available"];
  let overallStatus: QueueLevel = recent[0].status;
  let bestCount = -1;
  let bestLatest = -1;

  for (const level of levels) {
    const count = counts[level];
    const latest = latestByStatus[level];
    if (count > bestCount || (count === bestCount && latest > bestLatest)) {
      overallStatus = level;
      bestCount = count;
      bestLatest = latest;
    }
  }

  const newest = recent[0];
  const { minutesAgo, timeLabel } = formatMinutesAgoLabel(
    newest.reportedAt,
    nowMs,
  );

  return {
    status: overallStatus,
    isPrediction: false,
    totalReports: recent.length,
    counts,
    latestReport: {
      status: newest.status,
      reportedAt: new Date(newest.reportedAt).toISOString(),
      minutesAgo,
      timeLabel,
    },
  };
}

export function fallbackQueueLevelFromParkingStatus(
  status: ParkingStatus,
): QueueLevel {
  return status === "full" ? "jammed" : status;
}
