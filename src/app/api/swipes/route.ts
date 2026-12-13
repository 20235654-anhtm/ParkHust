import type { NextRequest } from "next/server";

import { getParkingById } from "@/lib/services/parking-status";
import { addSwipeEvent } from "@/lib/services/store";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }

  const { parkingId, gateId, direction } = (body ?? {}) as {
    parkingId?: string;
    gateId?: string;
    direction?: string;
  };

  if (!parkingId || (direction !== "in" && direction !== "out")) {
    return Response.json(
      { error: "Cần truyền parkingId và direction ('in' | 'out')" },
      { status: 400 },
    );
  }

  const swipe = addSwipeEvent({ parkingId, gateId, direction });
  if (!swipe) {
    return Response.json({ error: "Không tìm thấy nhà xe" }, { status: 404 });
  }

  const updatedParking = getParkingById(parkingId, { now: new Date() });
  return Response.json({ swipe, parking: updatedParking }, { status: 201 });
}
