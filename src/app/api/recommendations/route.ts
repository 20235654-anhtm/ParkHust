// Chức năng 3 – API đề xuất nhà xe phù hợp theo tòa học và giờ vào lớp (GET ?building=d8&time=06:45).
// Đọc trực tiếp trạng thái, dự đoán theo khung giờ và tuyến đi bộ từ Supabase (có fallback an toàn).

import { connection, type NextRequest } from "next/server";

import { ALL_CLASS_TIMES } from "@/lib/services/recommendation";
import { fetchRecommendationsFromSupabase } from "@/lib/services/recommendation-db";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function GET(request: NextRequest) {
  await connection();
  const buildingParam = request.nextUrl.searchParams
    .get("building")
    ?.trim()
    .toLowerCase();
  const rawTime = request.nextUrl.searchParams.get("time")?.trim();

  if (!buildingParam) {
    return Response.json(
      { error: "Thiếu tham số mã tòa học (building)." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (rawTime !== undefined && rawTime !== "" && !TIME_PATTERN.test(rawTime)) {
    return Response.json(
      { error: "Định dạng giờ (time) không hợp lệ, cần dạng HH:mm." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const classTime =
    rawTime && TIME_PATTERN.test(rawTime) ? rawTime : ALL_CLASS_TIMES[0];

  const result = await fetchRecommendationsFromSupabase({
    buildingId: buildingParam,
    classTime,
  });

  if (!result) {
    return Response.json(
      { error: `Không tìm thấy tòa học "${buildingParam}".` },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}
