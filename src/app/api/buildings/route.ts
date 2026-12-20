// Chức năng 3 – API lấy danh sách tòa học HUST (đọc từ Supabase + chuẩn hóa tọa độ từ contracts/campus.ts).

import { connection } from "next/server";

import { fetchBuildingsFromSupabase } from "@/lib/services/recommendation-db";

export async function GET() {
  await connection();
  const data = await fetchBuildingsFromSupabase();
  return Response.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
