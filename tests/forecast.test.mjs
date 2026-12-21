// Chức năng 5: kiểm tra dự đoán theo khung giờ với phản hồi Supabase giả lập, không cần khóa thật.
import test from "node:test";
import assert from "node:assert/strict";
import { getForecastSlots } from "../src/lib/services/forecast-slots.ts";

test("GET forecast", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-20T23:45:00Z") });
  process.env.SUPABASE_URL = "https://test.invalid";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  const current = { source: "forecast", capacity: 400, recent_feedback: null,
    last_report_at: "2026-12-20T23:30:00Z" };
  const samples = [{ time_slot: "06:30:00", avg_occupancy_rate: 0.75,
    predicted_available: 100, predicted_gate_status: "available", sample_days: 4, simulated: true }];
  const fetchMock = t.mock.method(globalThis, "fetch", async url => {
    if (url.searchParams.get("parking_id") === "eq.missing") return Response.json([]);
    if (url.pathname.endsWith("/current_parking_status")) return Response.json([current]);
    return Response.json(url.searchParams.get("day_of_week") === "eq.1" ? samples : []);
  });
  const get = (params = "", id = "a") =>
    getForecastSlots(new Request("https://example.org/?" + params), id);
  const body = async query => (await get(query)).json();
  for (const q of ["day=0", "day=8", "time=24:00", "day=1&day=2", "time=07:60"]) {
    assert.equal((await get(q)).status, 400);
  }
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal((await get("", "missing")).status, 404);
  const result = await body();
  assert.equal(result.dayOfWeek, 1);
  assert.equal(result.timeSlot, "06:30");
  assert.equal(result.selected.label, "Dự đoán");
  assert.equal(result.selected.level, 75);
  assert.equal(result.slots.length, 1);
  assert.equal((await body("day=2")).selected.source, "unknown");
  assert.equal((await body("time=07:00")).selected.level, null);
  current.recent_feedback = "wait";
  const report = (await body()).selected;
  assert.equal(report.source, "report");
  assert.equal(report.isPrediction, false);
  assert.equal(report.availableSpaces, null);
  current.source = "device";
  current.available_spaces = 0;
  current.status = "full";
  assert.equal((await body()).selected.level, 100);
  assert.equal((await body("time=06:29")).selected.source, "unknown");
  fetchMock.mock.mockImplementation(async () => new Response("private", { status: 403 }));
  assert.equal((await get()).status, 502);
});
