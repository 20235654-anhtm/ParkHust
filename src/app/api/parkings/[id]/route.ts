// Chức năng 2 – API lấy chi tiết 1 nhà xe.

import { connection, type NextRequest } from "next/server";

import { getParkingByIdAsync } from "@/lib/services/parking-status";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await params;
  const buildingId = request.nextUrl.searchParams.get("building");
  const latStr = request.nextUrl.searchParams.get("lat");
  const lngStr = request.nextUrl.searchParams.get("lng");
  const lat = latStr ? Number(latStr) : NaN;
  const lng = lngStr ? Number(lngStr) : NaN;
  const userLocation =
    Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;

  const parking = await getParkingByIdAsync(id, {
    buildingId,
    userLocation,
    now: new Date(),
  });

  if (!parking) {
    return Response.json({ error: "Không tìm thấy nhà xe" }, { status: 404 });
  }
  return Response.json({ parking });
}
