import type { NextRequest } from "next/server";

import { getParkingById } from "@/lib/services/parking-status";
import { addReportEvent } from "@/lib/services/store";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }

  const { parkingId, answer } = (body ?? {}) as {
    parkingId?: string;
    answer?: string;
  };

  if (!parkingId || (answer !== "fast" && answer !== "slow")) {
    return Response.json(
      { error: "Cần truyền parkingId và answer ('fast' | 'slow')" },
      { status: 400 },
    );
  }

  const report = addReportEvent({ parkingId, answer });
  if (!report) {
    return Response.json({ error: "Không tìm thấy nhà xe" }, { status: 404 });
  }

  const updatedParking = getParkingById(parkingId, { now: new Date() });
  return Response.json({ report, parking: updatedParking }, { status: 201 });
}
