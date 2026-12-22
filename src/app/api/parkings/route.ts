// Chức năng 1, 2, 5 – API lấy danh sách 8 nhà xe và tình trạng hiện tại / dự đoán / giờ cao điểm.

import { connection, type NextRequest } from "next/server";

import { fetchParkingsFromSupabase } from "@/lib/services/parking-db";

export async function GET(request: NextRequest) {
  await connection();
  const modeParam = request.nextUrl.searchParams.get("mode");
  const mode = modeParam === "rush-hour" ? "rush-hour" : "default";
  const sinceRaw = request.nextUrl.searchParams.get("since");
  const sinceParsed = sinceRaw ? Number(sinceRaw) : NaN;
  const rushSinceMs =
    mode === "rush-hour" && Number.isFinite(sinceParsed) && sinceParsed > 0
      ? sinceParsed
      : undefined;
  const data = await fetchParkingsFromSupabase(new Date(), mode, rushSinceMs);
  return Response.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
