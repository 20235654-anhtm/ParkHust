// Chức năng 4 – API nhận báo cáo 1 chạm của sinh viên sau khi gửi xe.

import { PARKING_LOTS } from "@/lib/contracts/campus";
import { insertParkingReport } from "@/lib/services/parking-db";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ." }, { status: 400 });
  }

  const payload = body as { parkingId?: unknown; answer?: unknown };
  const parkingId = typeof payload.parkingId === "string" ? payload.parkingId : "";
  const answer = payload.answer;

  if (!PARKING_LOTS.some((p) => p.id === parkingId)) {
    return Response.json({ error: "Mã nhà xe không hợp lệ." }, { status: 400 });
  }
  if (answer !== "fast" && answer !== "slow") {
    return Response.json(
      { error: "Giá trị answer phải là 'fast' hoặc 'slow'." },
      { status: 400 },
    );
  }

  const result = await insertParkingReport({ parkingId, answer });
  return Response.json({ ok: true, ...result }, { status: 201 });
}
