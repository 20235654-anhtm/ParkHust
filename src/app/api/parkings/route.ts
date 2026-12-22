// Chức năng 1, 2, 5 – API lấy danh sách 7 nhà xe và tình trạng hiện tại / dự đoán.

import { connection } from "next/server";

import { fetchParkingsFromSupabase } from "@/lib/services/parking-db";

export async function GET() {
  await connection();
  const data = await fetchParkingsFromSupabase();
  return Response.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
