// Chức năng 1, 2: quẹt thẻ thì số chỗ đổi đúng, dùng database giả. Chạy: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve: (specifier, context, next) =>
    specifier.startsWith("@/")
      ? next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context)
      : next(specifier, context),
});
const { getGateStatus, recordSwipe } = await import("../src/lib/services/swipes.ts");

const START = Date.parse("2026-12-22T02:00:00Z");
const at = (seconds) => new Date(START + seconds * 1000);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function fakeSupabase(t) {
  process.env.SUPABASE_URL = "https://test.invalid";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  const db = {
    parking_lots: [{ id: "c5", capacity: 464 }],
    parking_gates: [{ id: "c5-main", parking_id: "c5" }],
    swipe_events: [],
    parking_status_history: [
      { parking_id: "c5", occupied_spaces: 452, recorded_at: at(0).toISOString(), last_observed_at: at(0).toISOString() },
    ],
    broadcasts: 0,
    failOn: null,
  };
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    const table = url.pathname.split("/").pop();
    if (db.failOn === table && init.method === "POST") return new Response("", { status: 500 });
    if (table === "broadcast") {
      db.broadcasts += 1;
      return new Response(null, { status: 202 });
    }
    if (init.method === "POST") {
      const row = JSON.parse(init.body);
      if (!db[table].some((r) => r.id && r.id === row.id)) db[table].push(row);
      return new Response(null, { status: 201 });
    }
    const q = url.searchParams;
    if (table === "parking_lots") return Response.json(db[table].filter((r) => `eq.${r.id}` === q.get("id")));
    if (table === "parking_status_history") return Response.json(db[table].slice(-1));
    if (table === "swipe_events") {
      return Response.json(db[table].filter((r) => r.occurred_at >= q.get("occurred_at").slice(4)));
    }
    return Response.json(db[table].filter((r) => `eq.${r.parking_id}` === q.get("parking_id")));
  });
  return db;
}
const swipe = (n, seconds, direction = "in", parkingId = "c5") =>
  recordSwipe({ id: uuid(n), parkingId, direction, source: "device", now: at(seconds) });

test("vào trừ 1, ra cộng 1, đủ 12 xe thì hết chỗ", async (t) => {
  const db = fakeSupabase(t);
  assert.equal((await swipe(1, 10)).free, 11);
  assert.equal((await swipe(2, 20, "out")).free, 12);
  for (let i = 0; i < 12; i += 1) await swipe(10 + i, 30 + i * 10);
  assert.equal(db.parking_status_history.at(-1).occupied_spaces, 464);
  assert.equal(db.broadcasts, 14);
});

test("máy gửi lại cùng một lượt thì chỉ tính một lần, kể cả khi lần trước lưu dở", async (t) => {
  const db = fakeSupabase(t);
  t.mock.method(console, "error", () => {});
  db.failOn = "parking_status_history";
  assert.equal((await swipe(1, 10)).httpStatus, 502);
  db.failOn = null;
  assert.equal((await swipe(1, 12)).free, 11);
  assert.equal((await swipe(1, 14)).free, 11);
});

test("lưu không được thì báo lỗi, báo tin hỏng thì lượt quẹt vẫn tính", async (t) => {
  const db = fakeSupabase(t);
  t.mock.method(console, "error", () => {});
  assert.equal((await swipe(1, 10, "in", "b1")).httpStatus, 422);
  db.failOn = "broadcast";
  assert.equal((await swipe(2, 20)).free, 11);
});

test("mức đông của cổng", () => {
  assert.equal(getGateStatus(1, 200, 464), "available");
  assert.equal(getGateStatus(1, 12, 464), "busy-soon");
  assert.equal(getGateStatus(5, 200, 464), "busy-soon");
  assert.equal(getGateStatus(8, 200, 464), "jammed");
});
