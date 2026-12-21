// Chức năng 3 – API đề xuất nhà xe phù hợp theo tòa học và giờ vào lớp (GET ?building=d8&time=06:45&date=2026-12-22).
// Đọc trực tiếp trạng thái, dự đoán theo khung giờ và tuyến đi bộ từ Supabase (có fallback an toàn).

import { connection, type NextRequest } from "next/server";

import {
  getClassTimeOptions,
  getVietnamDateTime,
  isValidDate,
} from "@/lib/services/class-time";
import { fetchRecommendationsFromSupabase } from "@/lib/services/recommendation-db";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function GET(request: NextRequest) {
  await connection();
  const buildingParam = request.nextUrl.searchParams
    .get("building")
    ?.trim()
    .toLowerCase();
  const rawTime = request.nextUrl.searchParams.get("time")?.trim();
  const rawDate = request.nextUrl.searchParams.get("date")?.trim();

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

  if (rawDate && !isValidDate(rawDate)) {
    return Response.json(
      { error: "Ngày (date) không hợp lệ, cần dạng YYYY-MM-DD." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Thiếu giờ thì lấy giờ web đang chọn sẵn; có giờ mà thiếu ngày thì hiểu là hôm nay
  const now = new Date();
  const [defaultDate, defaultTime] = getClassTimeOptions(now).defaultKey.split("T");
  const classTime = rawTime || defaultTime;
  const classDate =
    rawDate || (rawTime ? getVietnamDateTime(now).date : defaultDate);

  const result = await fetchRecommendationsFromSupabase({
    buildingId: buildingParam,
    classTime,
    classDate,
    now,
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
