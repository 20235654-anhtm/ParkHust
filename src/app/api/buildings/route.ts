import { connection } from "next/server";

import { HUST_BUILDINGS } from "@/lib/services/campus-data";

export async function GET() {
  await connection();
  return Response.json({ buildings: HUST_BUILDINGS });
}
