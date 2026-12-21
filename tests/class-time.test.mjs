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
  getClassTimeOptions, isValidDate, resolveStatusTarget, toClassTimeOption, toCustomClassKey,
} = await import(
  "../src/lib/services/class-time.ts"
);
const { fetchRecommendationsFromSupabase } = await import(
  "../src/lib/services/recommendation-db.ts"
);

const at = (date, time) => new Date(`${date}T${time}:00+07:00`);
const TUE = "2026-12-22", WED = "2026-12-23", SAT = "2026-12-26", SUN = "2026-12-27", MON = "2026-12-28";

test("hai giờ vào lớp và giờ chọn sẵn", () => {
  const today = (t) => `${TUE}T${t}`, next = (t) => `${WED}T${t}`, monday = (t) => `${MON}T${t}`;
  const cases = [
    [TUE, "00:10", [today("06:45"), today("08:25")], 0],
    [TUE, "06:20", [today("06:45"), today("08:25")], 0],
    [TUE, "06:44", [today("06:45"), today("08:25")], 0],
    [TUE, "06:45", [today("06:45"), today("08:25")], 0],
    [TUE, "06:55", [today("06:45"), today("08:25")], 0],
    [TUE, "06:56", [today("06:45"), today("08:25")], 1],
    [TUE, "08:00", [today("06:45"), today("08:25")], 1],
    [TUE, "12:00", [today("10:15"), today("12:30")], 1],
    [TUE, "16:30", [today("16:00"), next("06:45")], 1],
    [TUE, "17:29", [today("16:00"), next("06:45")], 1],
    [TUE, "17:30", [next("06:45"), next("08:25")], 0],
    [TUE, "19:00", [next("06:45"), next("08:25")], 0],
    [SAT, "19:00", [monday("06:45"), monday("08:25")], 0],
    [SUN, "09:00", [monday("06:45"), monday("08:25")], 0],
  ];
  for (const [date, time, keys, selected] of cases) {
    const result = getClassTimeOptions(at(date, time));
    assert.deepEqual(result.options.map((o) => o.key), keys, `${date} ${time}`);
    assert.equal(result.defaultKey, keys[selected], `${date} ${time}`);
  }
  const notes = (d, t) => getClassTimeOptions(at(d, t)).options.map((o) => o.note);
  assert.deepEqual(notes(TUE, "08:00"), ["đã vào", "sắp tới"]);
  assert.deepEqual(notes(TUE, "19:00"), ["ngày mai", "ngày mai"]);
  assert.deepEqual(notes(SAT, "19:00"), ["thứ Hai", "thứ Hai"]);
});

test("giờ tự nhập", () => {
  const cases = [
    [TUE, "08:00", "13:15", `${TUE}T13:15`, "sắp tới"],
    [TUE, "08:00", "08:00", `${TUE}T08:00`, "đã vào"],
    [TUE, "08:10", "08:00", `${TUE}T08:00`, "đã vào"],
    [TUE, "08:11", "08:00", `${WED}T08:00`, "ngày mai"],
    [SAT, "19:00", "07:00", `${MON}T07:00`, "thứ Hai"],
    [SUN, "09:00", "14:00", `${SUN}T14:00`, "sắp tới"],
  ];
  for (const [date, now, input, key, note] of cases) {
    assert.equal(toCustomClassKey(input, at(date, now)), key);
    assert.equal(toClassTimeOption(key, at(date, now)).note, note);
  }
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
