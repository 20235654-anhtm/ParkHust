// Chức năng 4 – API nhận báo cáo 1 chạm sau khi người dùng để xe (POST /api/reports).

import { connection, type NextRequest } from "next/server";

import { PARKING_LOTS } from "@/lib/contracts/campus";
import type { ReportAnswer } from "@/lib/services/parking-report";
import { CAMPUS_TO_DB_LOT_IDS } from "@/lib/services/recommendation-db";
import {
  getSupabaseServerConfig,
  mutateSupabaseRest,
} from "@/lib/supabase/server";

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
  return value === "fast" || value === "slow";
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
      { error: "Trạng thái báo cáo (answer) chỉ nhận 'fast' hoặc 'slow'." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parkingId = body.parkingId;
  const answer = body.answer;
  const feedback = answer === "fast" ? "quick" : "wait";
  const nowIso = new Date().toISOString();

  let persisted = false;
  if (getSupabaseServerConfig()) {
    const dbLotIds = CAMPUS_TO_DB_LOT_IDS[parkingId] ?? [parkingId];
    // TODO: đối chiếu tên bảng/cột `reports` khi nhóm chốt schema Supabase chính thức.
    try {
      await mutateSupabaseRest("reports", "POST", {
        parking_id: dbLotIds[0],
        feedback,
        created_at: nowIso,
      });
      persisted = true;
    } catch {
      // Bỏ qua nếu bảng `reports` chưa tồn tại hoặc khác schema
    }

    try {
      await mutateSupabaseRest(
        "current_parking_status",
        "PATCH",
        {
          recent_feedback: feedback,
          last_report_at: nowIso,
        },
        {
          parking_id: `in.(${dbLotIds.join(",")})`,
        },
      );
      persisted = true;
    } catch {
      // Giữ fallback thành công để không làm gián đoạn trải nghiệm người dùng
    }
  }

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
