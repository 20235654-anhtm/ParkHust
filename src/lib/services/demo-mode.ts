// Server helper: quản lý trạng thái 2 mode "Mặc định" và "Giờ cao điểm" khi demo (đồng bộ với Supabase nếu có).

import { PARKING_LOTS, estimateCapacity } from "@/lib/contracts/campus";
import { RUSH_HOUR_PRESETS } from "@/lib/demo-state";
import {
  broadcastParkingsChanged,
  getSupabaseServerConfig,
  insertSupabaseRest,
  querySupabaseRest,
} from "@/lib/supabase/server";

type DemoServerState = {
  rushHourStartedAt: number | null;
  defaultModeSince: number | null;
};

function getGlobalDemoStore(): DemoServerState {
  const g = globalThis as typeof globalThis & {
    __parkhustDemoState?: DemoServerState;
  };
  if (!g.__parkhustDemoState) {
    g.__parkhustDemoState = {
      rushHourStartedAt: null,
      defaultModeSince: null,
    };
  }
  return g.__parkhustDemoState;
}

export function getDemoServerState(): DemoServerState {
  return getGlobalDemoStore();
}

/**
 * Kích hoạt và reset dữ liệu "Giờ cao điểm":
 * - C7: 0 chỗ (Hết chỗ)
 * - C5: còn đúng 1 chỗ (quẹt thẻ vào sẽ chuyển Hết chỗ)
 * - D3 – D5: 620 chỗ (Thoáng, xanh)
 * - Nếu Supabase đã có các bãi này, ghi 1 dòng snapshot mới vào parking_status_history để /api/swipes chạy nối tiếp chính xác.
 */
export async function activateRushHourDemo(): Promise<{ syncedToDb: boolean }> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const store = getGlobalDemoStore();
  store.rushHourStartedAt = nowMs;
  store.defaultModeSince = null;

  if (!getSupabaseServerConfig()) {
    return { syncedToDb: false };
  }

  try {
    const dbLots =
      (await querySupabaseRest<{ id: string; capacity: number | null }>(
        "parking_lots",
        "id,capacity",
      )) ?? [];
    const dbCapacityById = new Map(dbLots.map((l) => [l.id, l.capacity]));

    let syncedCount = 0;
    await Promise.all(
      PARKING_LOTS.map(async (lot) => {
        if (!dbCapacityById.has(lot.id)) return;
        const capacity = dbCapacityById.get(lot.id) ?? estimateCapacity(lot.areaM2);
        const preset = RUSH_HOUR_PRESETS[lot.id];
        const free = Math.min(capacity, Math.max(0, preset.free));
        const occupied = capacity - free;

        await insertSupabaseRest("parking_status_history", {
          parking_id: lot.id,
          recorded_at: nowIso,
          last_observed_at: nowIso,
          capacity,
          occupied_spaces: occupied,
          gate_status: preset.gateStatus,
          vehicles_per_minute: preset.perMinute,
          source: "simulator",
        }).catch(() => false);
        syncedCount += 1;
      }),
    );

    if (syncedCount > 0) {
      await broadcastParkingsChanged().catch(() => undefined);
    }
    return { syncedToDb: syncedCount > 0 };
  } catch {
    return { syncedToDb: false };
  }
}

export async function activateDefaultDemo(): Promise<void> {
  const store = getGlobalDemoStore();
  store.rushHourStartedAt = null;
  store.defaultModeSince = Date.now();
}
