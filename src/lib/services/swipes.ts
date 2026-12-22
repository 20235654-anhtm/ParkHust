// Chức năng 1, 2 – Lưu lượt quẹt thẻ, tính lại số chỗ của nhà xe rồi báo cho các trang đang mở.

import { recordSwipeInMemory } from "@/lib/services/queue-status";
import type { ParkingStatus } from "@/lib/status";
import {
  broadcastParkingsChanged,
  getSupabaseServerConfig,
  insertSupabaseRest,
  querySupabaseRest,
} from "@/lib/supabase/server";

/** Số phút gần nhất dùng để tính tốc độ xe vào */
const RATE_WINDOW_MINUTES = 3;
// TODO: nhóm chốt các ngưỡng này sau khi khảo sát thực tế
const JAMMED_PER_MINUTE = 8;
const BUSY_PER_MINUTE = 5;
const LOW_FREE_RATIO = 0.1;

type SwipeRow = { direction: "in" | "out"; occurred_at: string };

export type SwipeResult =
  | { ok: true; free: number; total: number }
  | { ok: false; httpStatus: 422 | 502 | 503; error: string };

export function getGateStatus(
  perMinute: number,
  free: number,
  total: number,
): Exclude<ParkingStatus, "full"> {
  if (perMinute >= JAMMED_PER_MINUTE) return "jammed";
  if (perMinute >= BUSY_PER_MINUTE || free / total < LOW_FREE_RATIO) return "busy-soon";
  return "available";
}

export async function recordSwipe(params: {
  /** Mã của lượt quẹt; máy gửi lại cùng mã thì chỉ tính một lần */
  id: string;
  parkingId: string;
  gateId?: string;
  direction: "in" | "out";
  source: "device" | "simulator";
  now?: Date;
}): Promise<SwipeResult> {
  if (!getSupabaseServerConfig()) {
    return { ok: false, httpStatus: 503, error: "Web chưa được nối với database." };
  }

  const { parkingId, source } = params;
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  const windowStart = now.getTime() - RATE_WINDOW_MINUTES * 60_000;

  try {
    const [lots, gates] = await Promise.all([
      querySupabaseRest<{ capacity: number | null }>("parking_lots", "capacity", {
        id: `eq.${parkingId}`,
      }),
      querySupabaseRest<{ id: string }>("parking_gates", "id", {
        parking_id: `eq.${parkingId}`,
      }),
    ]);
    const total = lots?.[0]?.capacity;
    const gateIds = (gates ?? []).map((g) => g.id);
    const gateId = params.gateId ?? `${parkingId}-main`;
    if (!total || !gateIds.includes(gateId)) {
      return {
        ok: false,
        httpStatus: 422,
        error: `Database chưa có nhà xe "${parkingId}" hoặc cổng "${gateId}".`,
      };
    }

    await insertSupabaseRest(
      "swipe_events",
      { id: params.id, gate_id: gateId, direction: params.direction, occurred_at: nowIso, source },
      { ignoreDuplicates: true },
    );

    // Số xe hiện tại = số xe ở lần tính gần nhất + các lượt quẹt sau lần đó.
    // Nhờ vậy lần trước lưu dở thì lần sau vẫn tính bù được.
    const [latest] =
      (await querySupabaseRest<{ occupied_spaces: number; last_observed_at: string }>(
        "parking_status_history",
        "occupied_spaces,last_observed_at",
        { parking_id: `eq.${parkingId}`, order: "recorded_at.desc", limit: "1" },
      )) ?? [];
    const countedUntil = latest ? Date.parse(latest.last_observed_at) : 0;
    const swipes =
      (await querySupabaseRest<SwipeRow>("swipe_events", "direction,occurred_at", {
        gate_id: `in.(${gateIds.join(",")})`,
        occurred_at: `gte.${new Date(Math.min(countedUntil, windowStart)).toISOString()}`,
      })) ?? [];

    let occupied = latest?.occupied_spaces ?? 0;
    let recentIn = 0;
    for (const swipe of swipes) {
      const at = Date.parse(swipe.occurred_at);
      if (at > countedUntil) occupied += swipe.direction === "in" ? 1 : -1;
      if (at > windowStart && swipe.direction === "in") recentIn += 1;
    }
    occupied = Math.min(total, Math.max(0, occupied));
    const free = total - occupied;
    const perMinute = recentIn / RATE_WINDOW_MINUTES;

    await insertSupabaseRest(
      "parking_status_history",
      {
        parking_id: parkingId,
        recorded_at: nowIso,
        last_observed_at: nowIso,
        capacity: total,
        occupied_spaces: occupied,
        gate_status: getGateStatus(perMinute / gateIds.length, free, total),
        vehicles_per_minute: Number(perMinute.toFixed(2)),
        source,
      },
      { ignoreDuplicates: true },
    );

    if (params.direction === "in") {
      recordSwipeInMemory(parkingId, now.getTime());
    }

    // Số đã lưu xong, nên báo tin hỏng thì chỉ ghi log chứ không coi là quẹt lỗi
    await broadcastParkingsChanged().catch((error) =>
      console.error("[swipes] Không báo được cho các trang đang mở:", error),
    );
    return { ok: true, free, total };
  } catch (error) {
    console.error("[swipes] Không lưu được lượt quẹt:", error);
    return { ok: false, httpStatus: 502, error: "Không lưu được lượt quẹt vào database." };
  }
}
