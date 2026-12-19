// Chức năng 3 – API lấy danh sách tòa học HUST.

import { connection } from "next/server";

import { getBuildingsList } from "@/lib/services/recommendation";

export async function GET() {
  await connection();
  const buildings = getBuildingsList();
  return Response.json({ buildings });
}
