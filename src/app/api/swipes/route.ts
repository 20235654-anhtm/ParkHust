// Chức năng 1 & 2 – API nhận lượt quẹt thẻ từ Arduino Bridge / thiết bị thật / script giả lập.

import type { NextRequest } from "next/server";

import { getParkingByIdAsync } from "@/lib/services/parking-status";
import { addSwipeEvent } from "@/lib/services/store";
import { recordSwipeToSupabase } from "@/lib/services/supabase-parking";

export async function POST(request: NextRequest) {
  const requiredKey = process.env.DEVICE_API_KEY;
  if (requiredKey) {
    const providedKey = request.headers.get("x-device-key");
    if (providedKey !== requiredKey) {
      return Response.json(
        { error: "Thiếu hoặc sai header x-device-key" },
        { status: 401 },
      );
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }

  const { id, parkingId, gateId, direction, source } = (body ?? {}) as {
    id?: string;
    parkingId?: string;
    gateId?: string;
    direction?: string;
    source?: string;
  };

  if (!parkingId || (direction !== "in" && direction !== "out")) {
    return Response.json(
      { error: "Cần truyền parkingId và direction ('in' | 'out')" },
      { status: 400 },
    );
  }

  const resolvedSource: "device" | "simulator" =
    source === "device" ? "device" : "simulator";
  const now = new Date();

  const swipe = addSwipeEvent({
    parkingId,
    gateId,
    direction,
    timestamp: now.getTime(),
  });
  if (!swipe) {
    return Response.json({ error: "Không tìm thấy nhà xe" }, { status: 404 });
  }

  const dbResult = await recordSwipeToSupabase({
    id,
    parkingId,
    gateId,
    direction,
    source: resolvedSource,
    now,
  });

  const updatedParking = await getParkingByIdAsync(parkingId, { now });
  return Response.json(
    {
      swipe,
      parking: updatedParking,
      storage: dbResult.persisted ? "supabase" : "memory",
      ...(dbResult.duplicate ? { duplicate: true } : {}),
      ...(dbResult.error ? { dbError: dbResult.error } : {}),
    },
    { status: 201 },
  );
}
