import { connection, type NextRequest } from "next/server";

import { getAllParkingSummaries } from "@/lib/services/parking-status";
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
  const data = getAllParkingSummaries({
    buildingId,
    userLocation,
    now: new Date(),
  });
  return Response.json(data);
}
