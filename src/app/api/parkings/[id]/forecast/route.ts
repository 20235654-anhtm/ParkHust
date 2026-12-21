// Chức năng 5 – API lấy mức đông dự đoán theo ngày trong tuần và khung giờ cho một nhà xe.

import { connection, type NextRequest } from "next/server";

import { PARKING_LOTS } from "@/lib/contracts/campus";
import { getForecastSlots } from "@/lib/services/forecast-slots";
import { fetchParkingForecastFromSupabase } from "@/lib/services/parking-db";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;

  // Mã nhà xe trên bản đồ (c5, b1…) trả dữ liệu theo giờ cho giao diện.
  // Mã khác là mã bãi trong DB (a, hust-c7…), trả khung 30 phút.
  if (!PARKING_LOTS.some((lot) => lot.id === id)) {
    return getForecastSlots(request, id);
  }

  const rawDay = request.nextUrl.searchParams.get("day");
  const dayOfWeek = rawDay ? Number(rawDay) : undefined;

  if (
    dayOfWeek !== undefined &&
    (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7)
  ) {
    return Response.json(
      { error: "Tham số day phải là số nguyên từ 1 (Thứ Hai) đến 7 (Chủ Nhật)." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const forecast = await fetchParkingForecastFromSupabase({
    parkingId: id,
    dayOfWeek,
  });

  if (!forecast) {
    return Response.json(
      { error: `Không tìm thấy nhà xe "${id}".` },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(forecast, {
    headers: { "Cache-Control": "no-store" },
  });
}
