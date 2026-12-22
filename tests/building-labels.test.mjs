// Chức năng 3: ghim tòa đang chọn không được che nhà xe, nhãn không đè lên nhau.
import test from "node:test";
import assert from "node:assert/strict";
import { placeBuildingLabels } from "../src/lib/building-labels.ts";
import { BUILDINGS, PARKING_LOTS } from "../src/lib/contracts/campus.ts";

function toPoint({ lat, lng }, zoom) {
  const size = 256 * 2 ** zoom, r = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * size, y: ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * size };
}

test("tên trên ghim không che huy hiệu nhà xe, với cả 26 tòa", () => {
  const covered = [];
  for (const zoom of [15, 16, 17, 18, 19]) {
    const lots = PARKING_LOTS.map((p) => ({ point: toPoint(p, zoom), compact: zoom < 17 }));
    for (const b of BUILDINGS) {
      const p = toPoint(b, zoom), w = b.name.length * 9 + 20;
      const [{ side, tip }] = placeBuildingLabels(
        [{ id: b.id, name: b.name, kind: "selected", point: p }], lots,
      );
      const [left, right, top, bottom] = {
        up: [-w / 2, w / 2, -tip - 28, -tip], down: [-w / 2, w / 2, tip, tip + 28],
        left: [-w - tip, -tip, -14, 14], right: [tip, w + tip, -14, 14],
      }[side];
      lots.forEach((lot, i) => {
        const dx = lot.point.x - p.x, dy = lot.point.y - p.y, half = lot.compact ? 18 : 40;
        if (dx + half > left && dx - half < right && dy + 14 > top && dy - 14 < bottom) {
          covered.push(`${zoom} ${b.id} che ${PARKING_LOTS[i].id}`);
        }
      });
    }
  }
  assert.deepEqual(covered, []);
});

test("nhãn tòa khác bị ẩn khi hết chỗ, nhãn tòa đã lưu thì luôn còn", () => {
  const at = { x: 0, y: 0 };
  const run = (kind) => placeBuildingLabels(
    [{ id: "a", name: "D5", kind, point: at }], [{ point: at, compact: false }],
  ).length;
  assert.equal(run("other"), 0);
  assert.equal(run("saved"), 1);
});
