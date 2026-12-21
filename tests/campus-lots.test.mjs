// Chức năng 1: danh sách nhà xe trong file SQL phải khớp với contract của web.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PARKING_LOTS } from "../src/lib/contracts/campus.ts";

test("campus-lots.sql khớp campus.ts", () => {
  const sql = readFileSync(new URL("../supabase/campus-lots.sql", import.meta.url), "utf8");
  const rows = [...sql.matchAll(/\('([^']+)','([^']+)',([\d.]+),([\d.]+),(\d+)\)/g)].map(
    ([, id, name, lat, lng, area]) => ({ id, name, lat: +lat, lng: +lng, areaM2: +area }),
  );
  const lots = PARKING_LOTS.map(({ id, name, lat, lng, areaM2 }) => ({ id, name, lat, lng, areaM2 }));
  assert.deepEqual(rows, lots);
});
