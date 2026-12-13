import { connection, type NextRequest } from "next/server";

import { HUST_PARKINGS } from "@/lib/services/campus-data";
import { buildParkingForecast } from "@/lib/services/forecast";
import { getParkingById } from "@/lib/services/parking-status";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await params;
  const seed = HUST_PARKINGS.find((p) => p.id === id);
  if (!seed) {
    return Response.json({ error: "Không tìm thấy nhà xe" }, { status: 404 });
  }

  const now = new Date();
  const live = getParkingById(id, { now });
  const forecast = buildParkingForecast(seed, now, live?.isPrediction ?? true);
  return Response.json({ forecast });
}
