// Kho dữ liệu RAM fallback (giữ qua hot-reload bằng globalThis) cho 7 nhà xe chính thức.
// Khi chưa cấu hình Supabase (.env.local), mọi API vẫn đọc/ghi mượt trên kho này.

import { CAMPUS_PARKING_CONFIGS } from "@/lib/services/campus-gates";
import type { ReportRecord, SwipeEventRecord } from "@/types/parking";

type ParkingBaseline = {
  baseParked: number;
};

type LocalDatabase = {
  initializedAt: number;
  lastAutoTickAt: number;
  baselines: Record<string, ParkingBaseline>;
  swipes: SwipeEventRecord[];
  reports: ReportRecord[];
};

declare global {
  var __parkhustUnifiedDb: LocalDatabase | undefined;
}

function makeSwipeSeries(params: {
  parkingId: string;
  gateId: string;
  nowMs: number;
  intervalSec: number;
  count: number;
  direction?: "in" | "out";
}): SwipeEventRecord[] {
  const out: SwipeEventRecord[] = [];
  const dir = params.direction ?? "in";
  for (let i = params.count - 1; i >= 0; i--) {
    const jitterMs = ((i % 3) - 1) * 300;
    const ts = params.nowMs - i * params.intervalSec * 1000 + jitterMs;
    out.push({
      id: `seed-${params.gateId}-${ts}-${i}`,
      parkingId: params.parkingId,
      gateId: params.gateId,
      direction: dir,
      timestamp: ts,
    });
  }
  return out;
}

function createInitialDb(nowMs: number): LocalDatabase {
  // Khớp trạng thái demo của origin/main trên 7 nhà xe chính thức
  const baselines: Record<string, ParkingBaseline> = {
    c5: { baseParked: 270 },      // ~186 trống (Còn chỗ)
    b1: { baseParked: 468 },      // ~54 trống (Sắp tắc)
    b6: { baseParked: 300 },      // ~310 trống (Còn chỗ)
    b13: { baseParked: 257 },     // 0 trống (Đã đầy)
    "d3-d5": { baseParked: 1250 }, // ~420 trống nhưng cổng quẹt sát (Đang tắc)
    "d4-6-8": { baseParked: 437 }, // ~39 trống (Sắp tắc)
    "d7-d9": { baseParked: 633 },  // dữ liệu cũ > 30 phút -> Dự đoán (~520 trống)
  };

  const swipes: SwipeEventRecord[] = [
    ...makeSwipeSeries({
      parkingId: "c5",
      gateId: "c5-main",
      nowMs: nowMs - 8_000,
      intervalSec: 20,
      count: 8,
    }),
    ...makeSwipeSeries({
      parkingId: "b1",
      gateId: "b1-main",
      nowMs: nowMs - 6_000,
      intervalSec: 9.0,
      count: 12,
    }),
    ...makeSwipeSeries({
      parkingId: "b1",
      gateId: "b1-sub",
      nowMs: nowMs - 14_000,
      intervalSec: 22,
      count: 6,
    }),
    ...makeSwipeSeries({
      parkingId: "b6",
      gateId: "b6-main",
      nowMs: nowMs - 10_000,
      intervalSec: 24,
      count: 6,
    }),
    ...makeSwipeSeries({
      parkingId: "b13",
      gateId: "b13-main",
      nowMs: nowMs - 40_000,
      intervalSec: 20,
      count: 2,
    }),
    ...makeSwipeSeries({
      parkingId: "d3-d5",
      gateId: "d3-d5-main",
      nowMs: nowMs - 3_000,
      intervalSec: 5.5,
      count: 24,
    }),
    ...makeSwipeSeries({
      parkingId: "d3-d5",
      gateId: "d3-d5-sub",
      nowMs: nowMs - 4_000,
      intervalSec: 5.8,
      count: 24,
    }),
    ...makeSwipeSeries({
      parkingId: "d4-6-8",
      gateId: "d4-6-8-main",
      nowMs: nowMs - 7_000,
      intervalSec: 9.2,
      count: 12,
    }),
    // Nhà xe d7-d9: sự kiện cũ từ 35 phút trước -> hệ thống tự chuyển sang Dự đoán
    ...makeSwipeSeries({
      parkingId: "d7-d9",
      gateId: "d7-d9-main",
      nowMs: nowMs - 35 * 60_000,
      intervalSec: 15,
      count: 8,
    }),
  ];

  return {
    initializedAt: nowMs,
    lastAutoTickAt: nowMs,
    baselines,
    swipes,
    reports: [],
  };
}

function refreshAutoSimulation(db: LocalDatabase, nowMs: number) {
  const elapsedSec = (nowMs - db.lastAutoTickAt) / 1000;
  if (elapsedSec < 25) return;
  db.lastAutoTickAt = nowMs;

  const feeds: {
    parkingId: string;
    gateId: string;
    intervalSec: number;
    pairs: number;
  }[] = [
    { parkingId: "c5", gateId: "c5-main", intervalSec: 20, pairs: 1 },
    { parkingId: "b1", gateId: "b1-main", intervalSec: 9.0, pairs: 2 },
    { parkingId: "b6", gateId: "b6-main", intervalSec: 24, pairs: 1 },
    { parkingId: "d3-d5", gateId: "d3-d5-main", intervalSec: 5.5, pairs: 4 },
    { parkingId: "d3-d5", gateId: "d3-d5-sub", intervalSec: 5.8, pairs: 4 },
    { parkingId: "d4-6-8", gateId: "d4-6-8-main", intervalSec: 9.2, pairs: 2 },
  ];

  for (const cfg of feeds) {
    for (let i = cfg.pairs - 1; i >= 0; i--) {
      const inTs = nowMs - i * cfg.intervalSec * 1000 - 1500;
      const outTs = inTs - 1200;
      db.swipes.push(
        {
          id: `auto-in-${cfg.gateId}-${inTs}-${i}`,
          parkingId: cfg.parkingId,
          gateId: cfg.gateId,
          direction: "in",
          timestamp: inTs,
        },
        {
          id: `auto-out-${cfg.gateId}-${outTs}-${i}`,
          parkingId: cfg.parkingId,
          gateId: cfg.gateId,
          direction: "out",
          timestamp: outTs,
        },
      );
    }
  }

  db.swipes.push(
    {
      id: `auto-out-b13-${nowMs}`,
      parkingId: "b13",
      gateId: "b13-main",
      direction: "out",
      timestamp: nowMs - 20_000,
    },
    {
      id: `auto-in-b13-${nowMs}`,
      parkingId: "b13",
      gateId: "b13-main",
      direction: "in",
      timestamp: nowMs - 12_000,
    },
  );

  const cutoff = nowMs - 2 * 3600_000;
  if (db.swipes.length > 800) {
    db.swipes = db.swipes.filter((s) => s.timestamp >= cutoff);
  }
}

export function getStore(nowMs = Date.now()): LocalDatabase {
  if (!globalThis.__parkhustUnifiedDb) {
    globalThis.__parkhustUnifiedDb = createInitialDb(nowMs);
  }
  refreshAutoSimulation(globalThis.__parkhustUnifiedDb, nowMs);
  return globalThis.__parkhustUnifiedDb;
}

export function addSwipeEvent(input: {
  parkingId: string;
  gateId?: string;
  direction: "in" | "out";
  timestamp?: number;
}): SwipeEventRecord | null {
  const parking = CAMPUS_PARKING_CONFIGS.find((p) => p.id === input.parkingId);
  if (!parking) return null;
  const gate =
    parking.gates.find((g) => g.id === input.gateId) ?? parking.gates[0];
  const ts = input.timestamp ?? Date.now();
  const db = getStore(ts);

  const record: SwipeEventRecord = {
    id: `sw-${gate.id}-${ts}-${Math.random().toString(36).slice(2, 7)}`,
    parkingId: parking.id,
    gateId: gate.id,
    direction: input.direction,
    timestamp: ts,
  };
  db.swipes.push(record);
  return record;
}

export function addReportEvent(input: {
  parkingId: string;
  answer: "fast" | "slow";
  timestamp?: number;
}): ReportRecord | null {
  const parking = CAMPUS_PARKING_CONFIGS.find((p) => p.id === input.parkingId);
  if (!parking) return null;
  const ts = input.timestamp ?? Date.now();
  const db = getStore(ts);

  const record: ReportRecord = {
    id: `rp-${parking.id}-${ts}-${Math.random().toString(36).slice(2, 7)}`,
    parkingId: parking.id,
    answer: input.answer,
    timestamp: ts,
  };
  db.reports.push(record);
  return record;
}
