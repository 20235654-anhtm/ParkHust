// Chức năng 3: kiểm tra 2 giờ vào lớp hiện ra và số liệu đề xuất dùng theo giờ đó. Chạy: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Cho Node hiểu đường dẫn "@/..." giống Next.js
registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier.startsWith("@/")) {
      return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    if (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier)) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});
const {
  getClassTimeOptions, isLongStarted, isValidDate, resolveStatusTarget, toClassTimeOption,
} = await import(
  "../src/lib/services/class-time.ts"
);
const { fetchRecommendationsFromSupabase } = await import(
  "../src/lib/services/recommendation-db.ts"
);

const at = (date, time) => new Date(`${date}T${time}:00+07:00`);
const { getArriveBefore } = await import("../src/lib/services/recommendation.ts");
const TUE = "2026-12-22", WED = "2026-12-23", SUN = "2026-12-27", MON = "2026-12-28";

test("giờ vào lớp hôm nay và giờ chọn sẵn", () => {
  const cases = [
    [TUE, "00:10", ["06:45", "08:25"], "06:45"],
    [TUE, "06:44", ["06:45", "08:25"], "06:45"],
    [TUE, "06:45", ["06:45", "08:25"], "06:45"],
    [TUE, "06:55", ["06:45", "08:25"], "06:45"],
    [TUE, "06:56", ["06:45", "08:25"], "08:25"],
    [TUE, "12:00", ["10:15", "12:30"], "12:30"],
    // Không hiện giờ của ngày mai
    [TUE, "16:30", ["16:00"], "16:00"],
    [TUE, "17:29", ["16:00"], "16:00"],
    [TUE, "17:30", [], null],
    [SUN, "09:00", [], null],
  ];
  for (const [date, time, times, selected] of cases) {
    const result = getClassTimeOptions(at(date, time));
    assert.deepEqual(result.options.map((o) => o.key), times.map((t) => `${date}T${t}`), `${date} ${time}`);
    assert.equal(result.defaultKey, selected && `${date}T${selected}`, `${date} ${time}`);
  }
});

test("giờ tự nhập luôn là hôm nay", () => {
  const now = at(TUE, "08:11");
  assert.deepEqual(toClassTimeOption("13:15", now),
    { key: `${TUE}T13:15`, date: TUE, time: "13:15", started: false });
  assert.equal(toClassTimeOption("08:01", now).started, true);
  assert.equal(isLongStarted("08:01", now), false);
  assert.equal(isLongStarted("08:00", now), true);
});

test("giờ phải có mặt tính riêng cho từng nhà xe", () => {
  const lot = { status: "available", gates: [] };
  assert.equal(getArriveBefore(lot, 5, "14:10"), "14:02");
  assert.equal(getArriveBefore({ ...lot, status: "jammed" }, 5, "14:10"), "13:56");
  assert.equal(getArriveBefore(lot, 5, null), null);
});

test("chọn số hiện tại hay dự đoán", () => {
  const target = (d, t, now) => resolveStatusTarget(d, t, now);
  assert.deepEqual(target(TUE, "06:45", at(TUE, "07:05")),
    { useCurrent: true, isoDow: 2, halfHourSlot: "07:00:00" });
  assert.equal(target(TUE, "06:45", at(TUE, "06:35")).useCurrent, true);
  assert.deepEqual(target(TUE, "08:25", at(TUE, "07:05")),
    { useCurrent: false, isoDow: 2, halfHourSlot: "08:00:00" });
  assert.deepEqual(target(MON, "06:45", at(SUN, "20:00")),
    { useCurrent: false, isoDow: 1, halfHourSlot: "06:30:00" });
  assert.equal(target(TUE, null, at(TUE, "19:00")).useCurrent, true);
  // Cùng khung giờ nhưng khác ngày thì không phải số hiện tại
  assert.equal(target(WED, "06:45", at(TUE, "06:40")).useCurrent, false);
  assert.equal(isValidDate("2026-02-30"), false);
  assert.equal(isValidDate("2026-12-22"), true);
});

test("đề xuất đọc đúng số từ Supabase", async (t) => {
  process.env.SUPABASE_URL = "https://test.invalid";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  let forecastQuery;
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(String(input?.url ?? input));
    const table = url.pathname.split("/").at(-1);
    if (table === "current_parking_status") {
      return Response.json([{ parking_id: "c5", source: "device", available_spaces: 111,
        gate_status: "available", status: "available", vehicles_per_minute: 1, recent_feedback: null }]);
    }
    if (table === "parking_forecasts") {
      forecastQuery = [url.searchParams.get("day_of_week"), url.searchParams.get("time_slot")];
      return Response.json([{ parking_id: "c5", avg_occupancy_rate: 0.5, predicted_available: 222,
        predicted_gate_status: "available", sample_days: 4 }]);
    }
    return Response.json([]);
  });
  const c5 = async (classDate, classTime, now) => {
    const result = await fetchRecommendationsFromSupabase({ buildingId: "c5", classDate, classTime, now });
    assert.equal(result.classDate, classDate);
    return result.items.find((i) => i.parkingId === "c5");
  };
  const started = await c5(TUE, "06:45", at(TUE, "07:05"));
  assert.equal(started.free, 111);
  assert.equal(started.isPrediction, false);
  const monday = await c5(MON, "06:45", at(SUN, "20:00"));
  assert.equal(monday.free, 222);
  assert.equal(monday.isPrediction, true);
  assert.deepEqual(forecastQuery, ["eq.1", "eq.06:30:00"]);
});
