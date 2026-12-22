// Chức năng 6 & 7 – API tính đường đi trên khuôn viên HUST và thời gian đi bộ từ vị trí hiện tại.

import { connection, type NextRequest } from "next/server";

import { computeCampusDirections } from "@/lib/services/directions";

export async function GET(request: NextRequest) {
  await connection();
  const sp = request.nextUrl.searchParams;
  const parkingId = sp.get("parking")?.trim();
  const buildingId = sp.get("building")?.trim() || null;
  const fromLatRaw = sp.get("fromLat");
  const fromLngRaw = sp.get("fromLng");

  if (!parkingId) {
    return Response.json(
      { error: "Thiếu tham số parking." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  let userLocation: { lat: number; lng: number } | null = null;
  if (fromLatRaw !== null && fromLngRaw !== null) {
    const lat = Number(fromLatRaw);
    const lng = Number(fromLngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return Response.json(
        { error: "Tọa độ fromLat/fromLng không hợp lệ." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    userLocation = { lat, lng };
  }

  const directions = computeCampusDirections({
    parkingId,
    buildingId,
    userLocation,
  });

  if (!directions) {
    return Response.json(
      { error: `Không tìm thấy nhà xe "${parkingId}".` },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(directions, {
    headers: { "Cache-Control": "no-store" },
  });
}
