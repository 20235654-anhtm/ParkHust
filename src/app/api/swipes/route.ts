// API nhận sự kiện quẹt thẻ ở cổng (từ thiết bị thật hoặc script giả lập).

import { PARKING_LOTS } from "@/lib/contracts/campus";
import { insertSwipeEvent } from "@/lib/services/parking-db";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ." }, { status: 400 });
  }

  const payload = body as {
    parkingId?: unknown;
    gateId?: unknown;
    direction?: unknown;
    occurredAt?: unknown;
  };
  const parkingId = typeof payload.parkingId === "string" ? payload.parkingId : "";
  const direction = payload.direction;

  if (!PARKING_LOTS.some((p) => p.id === parkingId)) {
    return Response.json({ error: "Mã nhà xe không hợp lệ." }, { status: 400 });
  }
  if (direction !== "in" && direction !== "out") {
    return Response.json(
      { error: "direction phải là 'in' hoặc 'out'." },
      { status: 400 },
    );
  }

  const result = await insertSwipeEvent({
    parkingId,
    gateId: typeof payload.gateId === "string" ? payload.gateId : undefined,
    direction,
    occurredAt:
      typeof payload.occurredAt === "string" ? payload.occurredAt : undefined,
  });
  return Response.json({ ok: true, ...result }, { status: 201 });
}
