// Chức năng 1 – API lấy danh sách 7 nhà xe HUST kèm trạng thái thời gian thực / dự đoán.

import { connection, type NextRequest } from "next/server";

import { getAllParkingSummariesAsync } from "@/lib/services/parking-status";
import type { Coordinates } from "@/types/parking";

function parseUserLocation(req: NextRequest): Coordinates | null {
  const latStr = req.nextUrl.searchParams.get("lat");
  const lngStr = req.nextUrl.searchParams.get("lng");
  if (!latStr || !lngStr) return null;
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export async function GET(request: NextRequest) {
  await connection();
  const buildingId = request.nextUrl.searchParams.get("building");
  const userLocation = parseUserLocation(request);
  const data = await getAllParkingSummariesAsync({
    buildingId,
    userLocation,
    now: new Date(),
  });
  return Response.json(data);
}
