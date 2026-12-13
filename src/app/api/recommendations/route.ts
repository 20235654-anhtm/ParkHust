import { connection, type NextRequest } from "next/server";

import { PARKHUST_CONFIG } from "@/lib/config";
import { getRecommendationsForBuilding } from "@/lib/services/recommendation";

export async function GET(request: NextRequest) {
  await connection();
  const buildingId = request.nextUrl.searchParams.get("building");
  const classTime =
    request.nextUrl.searchParams.get("time") ?? PARKHUST_CONFIG.classTimes[0];

  if (!buildingId) {
    return Response.json(
      { error: "Thiếu tham số building" },
      { status: 400 },
    );
  }

  const latStr = request.nextUrl.searchParams.get("lat");
  const lngStr = request.nextUrl.searchParams.get("lng");
  const lat = latStr ? Number(latStr) : NaN;
  const lng = lngStr ? Number(lngStr) : NaN;
  const userLocation =
    Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;

  const result = getRecommendationsForBuilding({
    buildingId,
    classTime,
    userLocation,
    now: new Date(),
  });

  if (!result) {
    return Response.json({ error: "Không tìm thấy tòa học" }, { status: 404 });
  }

  return Response.json(result);
}
