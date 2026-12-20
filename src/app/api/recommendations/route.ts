// Chức năng 3 – API đề xuất nhà xe phù hợp theo tòa học và giờ vào lớp (GET ?building=d8&time=06:45).

import { connection, type NextRequest } from "next/server";

import { getAllParkingSummariesAsync } from "@/lib/services/parking-status";
import {
  ALL_CLASS_TIMES,
  getRecommendationsForBuilding,
} from "@/lib/services/recommendation";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function GET(request: NextRequest) {
  await connection();
  const buildingParam = request.nextUrl.searchParams.get("building")?.trim().toLowerCase();
  const rawTime = request.nextUrl.searchParams.get("time")?.trim();

  if (!buildingParam) {
    return Response.json(
      { error: "Thiếu tham số mã tòa học (building)." },
      { status: 400 },
    );
  }

  const classTime =
    rawTime && TIME_PATTERN.test(rawTime) ? rawTime : ALL_CLASS_TIMES[0];

  const { parkings } = await getAllParkingSummariesAsync({
    buildingId: buildingParam,
    now: new Date(),
  });

  const result = getRecommendationsForBuilding({
    buildingId: buildingParam,
    classTime,
    parkings,
  });

  if (!result) {
    return Response.json(
      { error: `Không tìm thấy tòa học "${buildingParam}".` },
      { status: 404 },
    );
  }

  return Response.json(result);
}
