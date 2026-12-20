// Chức năng 4 – API nhận báo cáo 1 chạm ("fast" | "slow") từ sinh viên.

import type { NextRequest } from "next/server";

import { getParkingByIdAsync } from "@/lib/services/parking-status";
import { addReportEvent } from "@/lib/services/store";
import { recordReportToSupabase } from "@/lib/services/supabase-parking";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu JSON không hợp lệ" }, { status: 400 });
  }

  const { sessionId, parkingId, answer } = (body ?? {}) as {
    sessionId?: string;
    parkingId?: string;
    answer?: string;
  };

  if (!parkingId || (answer !== "fast" && answer !== "slow")) {
    return Response.json(
      { error: "Cần truyền parkingId và answer ('fast' | 'slow')" },
      { status: 400 },
    );
  }

  const now = new Date();
  const report = addReportEvent({ parkingId, answer, timestamp: now.getTime() });
  if (!report) {
    return Response.json({ error: "Không tìm thấy nhà xe" }, { status: 404 });
  }

  const dbResult = await recordReportToSupabase({
    sessionId,
    parkingId,
    answer,
    now,
  });

  const updatedParking = await getParkingByIdAsync(parkingId, { now });
  return Response.json(
    {
      report,
      parking: updatedParking,
      storage: dbResult.persisted ? "supabase" : "memory",
      ...(dbResult.error ? { dbError: dbResult.error } : {}),
    },
    { status: 201 },
  );
}
