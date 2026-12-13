// Kho dữ liệu local trong bộ nhớ server (giữ qua hot-reload bằng globalThis).
// Lưu sự kiện quẹt thẻ ở cổng và báo cáo 1 chạm của sinh viên, đồng thời mô phỏng luồng thẻ trực tiếp.

import { HUST_PARKINGS } from "@/lib/services/campus-data";
import type { ReportRecord, SwipeEventRecord } from "@/types/parking";

type ParkingBaseline = {
  /** Số xe đã đỗ đầu buổi trước cửa sổ sự kiện gần đây */
  baseParked: number;
  /** Chế độ mô phỏng tự động để demo đủ 4 trạng thái + 1 nhà xe Dự đoán */
  autoFeedMode: "available" | "busy-soon" | "jammed" | "full" | "prediction-only";
};

type LocalDatabase = {
  initializedAt: number;
  lastAutoTickAt: number;
  baselines: Record<string, ParkingBaseline>;
  swipes: SwipeEventRecord[];
  reports: ReportRecord[];
};

declare global {
  var __parkhustDb: LocalDatabase | undefined;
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
    // Dao động rất nhỏ (±0.35s) để giống thiết bị quẹt thẻ thật
    const jitterMs = ((i % 3) - 1) * 350;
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
  const baselines: Record<string, ParkingBaseline> = {
    // Nhà xe C7: 600 chỗ, đang có ~445 xe -> còn ~155 chỗ, cổng vào nhanh
    c: { baseParked: 432, autoFeedMode: "available" },
    // Nhà xe D3-D5: 400 chỗ, đang có ~365 xe -> còn ~35 chỗ (8.7%), cổng chính hơi đông
    b: { baseParked: 344, autoFeedMode: "busy-soon" },
    // Nhà xe Parabol Giải Phóng: không có sự kiện quẹt thẻ mới -> dùng Dự đoán theo Thứ & khung giờ
    a: { baseParked: 510, autoFeedMode: "prediction-only" },
    // Nhà xe Nhà thi đấu: 500 chỗ, còn ~190 chỗ nhưng cổng Lê Thanh Nghị quẹt sát 5.6s/xe -> Đang tắc
    e: { baseParked: 278, autoFeedMode: "jammed" },
    // Nhà xe C9: 300 chỗ, đã đủ 300 xe -> Đã đầy
    d: { baseParked: 298, autoFeedMode: "full" },
  };

  const swipes: SwipeEventRecord[] = [
    // Nhà xe C7: quẹt thưa 19s/xe ở cổng chính, 26s/xe ở cổng phụ -> Vào nhanh (Còn chỗ - xanh lá)
    ...makeSwipeSeries({
      parkingId: "c",
      gateId: "c-main",
      nowMs: nowMs - 8_000,
      intervalSec: 19,
      count: 8,
    }),
    ...makeSwipeSeries({
      parkingId: "c",
      gateId: "c-sub",
      nowMs: nowMs - 14_000,
      intervalSec: 26,
      count: 5,
    }),

    // Nhà xe D3-D5: cổng chính ~8.8s/xe (Hơi đông), cổng phụ ~18s/xe (Vào nhanh)
    ...makeSwipeSeries({
      parkingId: "b",
      gateId: "b-main",
      nowMs: nowMs - 5_000,
      intervalSec: 8.8,
      count: 15,
    }),
    ...makeSwipeSeries({
      parkingId: "b",
      gateId: "b-sub",
      nowMs: nowMs - 11_000,
      intervalSec: 18,
      count: 6,
    }),

    // Nhà xe Nhà thi đấu: quẹt liên tục sát nhau 5.5s/xe -> Đang tắc ở cổng dù còn nhiều chỗ
    ...makeSwipeSeries({
      parkingId: "e",
      gateId: "e-main",
      nowMs: nowMs - 3_000,
      intervalSec: 5.5,
      count: 32,
    }),

    // Nhà xe C9: đã đầy, vừa có 2 xe cuối vào cách đây 1 phút
    ...makeSwipeSeries({
      parkingId: "d",
      gateId: "d-main",
      nowMs: nowMs - 45_000,
      intervalSec: 20,
      count: 2,
    }),

    // Nhà xe Parabol (a): dữ liệu quẹt thẻ cũ từ 35 phút trước -> hệ thống tự chuyển sang "Dự đoán"
    ...makeSwipeSeries({
      parkingId: "a",
      gateId: "a-main",
      nowMs: nowMs - 35 * 60_000,
      intervalSec: 6.0,
      count: 10,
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

/** Giữ luồng quẹt thẻ giả lập luôn tươi mới khi người dùng để trang mở lâu */
function refreshAutoSimulation(db: LocalDatabase, nowMs: number) {
  const elapsedSec = (nowMs - db.lastAutoTickAt) / 1000;
  if (elapsedSec < 25) return;

  db.lastAutoTickAt = nowMs;

  // Thêm cặp vào + ra cân bằng cho các nhà xe thời gian thực để dữ liệu luôn "sống"
  const feedConfigs: {
    parkingId: string;
    gateId: string;
    intervalSec: number;
    pairs: number;
  }[] = [
    { parkingId: "c", gateId: "c-main", intervalSec: 19, pairs: 2 },
    { parkingId: "b", gateId: "b-main", intervalSec: 8.8, pairs: 3 },
    { parkingId: "e", gateId: "e-main", intervalSec: 5.5, pairs: 5 },
  ];

  for (const cfg of feedConfigs) {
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

  // Giữ sự kiện của Nhà xe C9 (Đã đầy) có tín hiệu cổng còn online mà không đổi số chỗ (1 ra + 1 vào)
  db.swipes.push(
    {
      id: `auto-out-d-${nowMs}`,
      parkingId: "d",
      gateId: "d-main",
      direction: "out",
      timestamp: nowMs - 20_000,
    },
    {
      id: `auto-in-d-${nowMs}`,
      parkingId: "d",
      gateId: "d-main",
      direction: "in",
      timestamp: nowMs - 12_000,
    },
  );

  // Dọn bớt sự kiện quá cũ (> 2 giờ) để nhẹ bộ nhớ
  const cutoff = nowMs - 2 * 3600_000;
  if (db.swipes.length > 600) {
    db.swipes = db.swipes.filter((s) => s.timestamp >= cutoff);
  }
}

export function getStore(nowMs = Date.now()): LocalDatabase {
  if (!globalThis.__parkhustDb) {
    globalThis.__parkhustDb = createInitialDb(nowMs);
  }
  refreshAutoSimulation(globalThis.__parkhustDb, nowMs);
  return globalThis.__parkhustDb;
}

export function addSwipeEvent(input: {
  parkingId: string;
  gateId?: string;
  direction: "in" | "out";
  timestamp?: number;
}): SwipeEventRecord | null {
  const parking = HUST_PARKINGS.find((p) => p.id === input.parkingId);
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
  const parking = HUST_PARKINGS.find((p) => p.id === input.parkingId);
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
