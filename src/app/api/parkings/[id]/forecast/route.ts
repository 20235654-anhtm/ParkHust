// Chức năng 5: mức đông theo thứ và khung giờ tại Việt Nam.
import type { ParkingStatus } from "@/lib/status";

type Gate = Exclude<ParkingStatus, "full">;
type Forecast = {
  time_slot: string;
  avg_occupancy_rate: number;
  predicted_available: number | null;
  predicted_gate_status: Gate;
  sample_days: number;
  simulated: boolean;
};
type Current = {
  capacity: number | null;
  source: "device" | "simulator" | "forecast" | "unknown";
  last_observed_at: string | null;
  last_report_at: string | null;
  recent_feedback: "quick" | "wait" | null;
  available_spaces: number | null;
  status: ParkingStatus | null;
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function halfHour(time: string) {
  return time.slice(0, 3) + (Number(time.slice(3, 5)) < 30 ? "00" : "30");
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const query = new URL(request.url).searchParams;
  const day = query.get("day");
  const time = query.get("time");
  if (!/^[a-z0-9-]{1,64}$/.test(id) ||
      (day !== null && !/^[1-7]$/.test(day)) ||
      (time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
      query.getAll("day").length > 1 || query.getAll("time").length > 1) {
    return json({ error: "Mã bãi, thứ (1–7) hoặc giờ (HH:mm) không hợp lệ." }, 400);
  }

  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh", weekday: "short", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: string) => clock.find(p => p.type === type)!.value;
  const today = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(part("weekday")) + 1;
  const nowSlot = halfHour(part("hour") + ":" + part("minute"));
  const dayOfWeek = day === null ? today : Number(day);
  const timeSlot = time === null ? nowSlot : halfHour(time);
  const currentSlot = dayOfWeek === today && timeSlot === nowSlot;

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return json({ error: "Máy chủ chưa cấu hình Supabase." }, 503);

  async function read<T>(view: string, select: string, filters: Record<string,string>) {
    const url = new URL("/rest/v1/" + view, base);
    url.search = new URLSearchParams({ select, parking_id: "eq." + id, ...filters }).toString();
    const headers = new Headers({ apikey: key! });
    if (!key!.startsWith("sb_secret_")) headers.set("Authorization", "Bearer " + key);
    const res = await fetch(url, {
      headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error("Supabase");
    const rows = await res.json();
    if (!Array.isArray(rows)) throw new Error("Invalid response");
    return rows as T[];
  }

  try {
    const [[current], rows] = await Promise.all([
      read<Current>("current_parking_status",
        "capacity,source,last_observed_at,last_report_at,recent_feedback,available_spaces,status", {}),
      read<Forecast>("parking_forecasts",
        "time_slot,avg_occupancy_rate,predicted_available,predicted_gate_status,sample_days,simulated",
        { day_of_week: "eq." + dayOfWeek, order: "time_slot.asc" }),
    ]);
    if (!current) return json({ error: "Không tìm thấy nhà xe." }, 404);

    const slots = rows.map(row => ({
      timeSlot: row.time_slot.slice(0, 5),
      level: Math.round(row.avg_occupancy_rate * 100),
      availableSpaces: row.predicted_available,
      status: row.predicted_available === 0 ? "full" : row.predicted_gate_status,
      sampleDays: row.sample_days,
      simulated: row.simulated,
      isPrediction: true,
      label: "Dự đoán",
    }));
    const predicted = slots.find(slot => slot.timeSlot === timeSlot);
    const measured = currentSlot && ["device","simulator"].includes(current.source);
    const feedback = currentSlot ? current.recent_feedback : null;
    // Phản hồi nhanh/chờ chỉ mô tả cổng, không suy ra phần trăm lấp đầy.
    const selected = measured || feedback ? {
      source: measured ? current.source : "report",
      isPrediction: false, label: null, timeSlot, feedback,
      simulated: measured ? current.source === "simulator" : null,
      availableSpaces: measured ? current.available_spaces : null,
      status: measured ? current.status : null,
      level: measured && current.capacity && current.available_spaces !== null
        ? Math.round(100 * (1 - current.available_spaces / current.capacity)) : null,
    } : predicted ? { ...predicted, source: "forecast" } : {
      source: "unknown", isPrediction: false, label: "Chưa có thông tin",
      timeSlot, level: null, status: null, availableSpaces: null, simulated: null,
    };

    return json({
      parkingId: id, dayOfWeek, timeSlot, timeZone: "Asia/Ho_Chi_Minh",
      capacity: current.capacity, lastReportAt: current.last_report_at,
      lastObservedAt: current.last_observed_at, selected, slots,
    });
  } catch {
    return json({ error: "Không lấy được dữ liệu nhà xe." }, 502);
  }
}
