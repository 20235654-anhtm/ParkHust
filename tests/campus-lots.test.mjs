// Chức năng 1: nhà xe trong file SQL phải khớp mã, tên và sức chứa mà web đang dùng.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PARKING_LOTS, estimateCapacity } from "../src/lib/contracts/campus.ts";

test("campus-lots.sql khớp campus.ts", () => {
  const sql = readFileSync(new URL("../supabase/campus-lots.sql", import.meta.url), "utf8");
  const c5 = PARKING_LOTS.find((lot) => lot.id === "c5");
  assert.ok(sql.includes(`('${c5.id}', '${c5.name}', ${estimateCapacity(c5.areaM2)},`));
  assert.ok(sql.includes("('c5-main', 'c5',"));
});
