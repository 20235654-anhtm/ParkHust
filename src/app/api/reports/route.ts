// Chức năng 4 – API nhận báo cáo 1 chạm sau khi người dùng để xe (POST /api/reports).

import { connection, type NextRequest } from "next/server";

import { PARKING_LOTS } from "@/lib/contracts/campus";
import { insertParkingReport } from "@/lib/services/parking-db";
import type { ReportAnswer } from "@/lib/services/parking-report";
import {
  mapReportAnswerToQueueLevel,
  recordQueueReportInMemory,
} from "@/lib/services/queue-status";

type ReportRequestBody = {
  parkingId?: unknown;
  answer?: unknown;
};

function isValidParkingId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    PARKING_LOTS.some((lot) => lot.id === value)
  );
}

function isValidAnswer(value: unknown): value is ReportAnswer {
  return (
    value === "available" ||
    value === "busy-soon" ||
    value === "jammed" ||
    value === "fast" ||
    value === "slow"
  );
}

export async function POST(request: NextRequest) {
  await connection();

  let body: ReportRequestBody;
  try {
    body = (await request.json()) as ReportRequestBody;
  } catch {
    return Response.json(
      { error: "Dữ liệu gửi lên không đúng định dạng JSON." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isValidParkingId(body.parkingId)) {
    return Response.json(
      { error: "Mã nhà xe (parkingId) không hợp lệ." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isValidAnswer(body.answer)) {
    return Response.json(
      {
        error:
          "Trạng thái báo cáo (answer) chỉ nhận 'available', 'busy-soon', 'jammed', 'fast' hoặc 'slow'.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parkingId = body.parkingId;
  const answer = body.answer;
  const sessionId = crypto.randomUUID();
  const queueStatus = mapReportAnswerToQueueLevel(answer);
  recordQueueReportInMemory({
    sessionId,
    parkingId,
    status: queueStatus,
  });

  const feedback =
    answer === "fast" || answer === "available" ? "quick" : "wait";
  const { savedToDb: persisted } = await insertParkingReport({
    sessionId,
    parkingId,
    answer,
  });

  return Response.json(
    {
      ok: true,
      parkingId,
      answer,
      feedback,
      persisted,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
