// API nhận sự kiện quẹt thẻ ở cổng (từ thiết bị thật hoặc script giả lập).

import { PARKING_LOTS } from "@/lib/contracts/campus";
import { recordSwipe } from "@/lib/services/swipes";

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ." }, { status: 400 });
  }

  const payload = (body ?? {}) as Record<string, unknown>;
  const { id, parkingId, gateId, direction, source } = payload;

  if (typeof parkingId !== "string" || !PARKING_LOTS.some((p) => p.id === parkingId)) {
    return Response.json({ error: "Mã nhà xe không hợp lệ." }, { status: 400 });
  }
  if (direction !== "in" && direction !== "out") {
    return Response.json(
      { error: "direction phải là 'in' hoặc 'out'." },
      { status: 400 },
    );
  }

  const result = await recordSwipe({
    id: typeof id === "string" && UUID_PATTERN.test(id) ? id : crypto.randomUUID(),
    parkingId,
    gateId: typeof gateId === "string" ? gateId : undefined,
    direction,
    source: source === "simulator" ? "simulator" : "device",
  });
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.httpStatus });
  }
  return Response.json(result, { status: 201 });
}
