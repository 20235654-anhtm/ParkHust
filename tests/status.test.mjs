// Dùng chung: tên tình trạng cổng ghép từ tên trạng thái và báo cáo gần đây.
import test from "node:test";
import assert from "node:assert/strict";
import { getGateSummary, getReportNote } from "../src/lib/status.ts";

test("tên tình trạng cổng", () => {
  assert.equal(getGateSummary("available"), "Cổng thoáng");
  assert.equal(getGateSummary("busy-soon"), "Cổng đông");
  assert.equal(getGateSummary("jammed"), "Cổng tắc");
  assert.equal(getGateSummary("full"), "");
});

test("ghi chú báo cáo chỉ hiện khi khớp tình trạng", () => {
  assert.equal(getReportNote("busy-soon", "wait"), "Vừa có người báo");
  assert.equal(getReportNote("available", "quick"), "Vừa có người báo");
  assert.equal(getReportNote("jammed", "quick"), "");
  assert.equal(getReportNote("full", "wait"), "");
  assert.equal(getReportNote("available", null), "");
});
