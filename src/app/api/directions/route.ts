// Chức năng 6 & 7 – API tính lộ trình nội bộ HUST (Dijkstra) & thời gian đi bộ / đi xe.

import { connection, type NextRequest } from "next/server";

import { PARKHUST_CONFIG } from "@/lib/config";
import { getParkingByIdAsync } from "@/lib/services/parking-status";
import { buildRoutePlan } from "@/lib/services/routing";

export async function GET(request: NextRequest) {
  await connection();
  const parkingId = request.nextUrl.searchParams.get("parking");
  const buildingId = request.nextUrl.searchParams.get("building");
  const classTime =
    request.nextUrl.searchParams.get("time") ?? PARKHUST_CONFIG.classTimes[0];

  if (!parkingId) {
    return Response.json({ error: "Thiếu tham số parking" }, { status: 400 });
  }

  const latStr = request.nextUrl.searchParams.get("lat");
  const lngStr = request.nextUrl.searchParams.get("lng");
  const lat = latStr ? Number(latStr) : NaN;
  const lng = lngStr ? Number(lngStr) : NaN;
  const userLocation =
    Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;

  const parkingSummary = await getParkingByIdAsync(parkingId, {
    buildingId,
    userLocation,
    now: new Date(),
  });
  if (!parkingSummary) {
    return Response.json({ error: "Không tìm thấy nhà xe" }, { status: 404 });
  }

  const gateWaitMinutes =
    PARKHUST_CONFIG.gate.estimatedWaitMinutes[parkingSummary.status];

  const route = buildRoutePlan({
    userLocation,
    parkingId,
    buildingId,
    classTime,
    gateWaitMinutes,
  });

  if (!route) {
    return Response.json({ error: "Không tạo được lộ trình" }, { status: 404 });
  }

  return Response.json({ route });
}
