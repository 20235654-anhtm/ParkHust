// API bật / reset chế độ demo ("default" | "rush-hour").

import { connection, type NextRequest } from "next/server";

import {
  activateDefaultDemo,
  activateRushHourDemo,
} from "@/lib/services/demo-mode";

export async function POST(request: NextRequest) {
  await connection();

  let body: { mode?: unknown };
  try {
    body = (await request.json()) as { mode?: unknown };
  } catch {
    return Response.json(
      { error: "Dữ liệu JSON không hợp lệ." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (body.mode === "rush-hour") {
    const result = await activateRushHourDemo();
    return Response.json(
      { ok: true, mode: "rush-hour", ...result },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (body.mode === "default") {
    await activateDefaultDemo();
    return Response.json(
      { ok: true, mode: "default" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(
    { error: "mode chỉ nhận 'default' hoặc 'rush-hour'." },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}
