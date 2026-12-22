// Script giả lập thiết bị quẹt thẻ ở cổng nhà xe gửi trực tiếp vào POST /api/swipes.
// Chạy khi đang mở `npm run dev`:
//   npm run simulate
// Các tùy chọn:
//   node scripts/simulate-swipes.mjs --parking=c5 --mode=jam
//   node scripts/simulate-swipes.mjs --parking=c5 --gate=c5-main --source=device --count=5
//   node scripts/simulate-swipes.mjs --parking=c5 --key=YOUR_DEVICE_API_KEY

import { randomUUID } from "node:crypto";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const idx = a.indexOf("=");
      if (idx === -1) return [a.slice(2), "true"];
      return [a.slice(2, idx), a.slice(idx + 1)];
    }),
);

const BASE_URL = (args.url ?? process.env.PARKHUST_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
const targetParking = args.parking ?? "c5";
const targetGate = args.gate ?? "";
const mode = args.mode ?? "normal"; // "normal" | "jam" | "exit"
const source = args.source === "device" ? "device" : "simulator";
const apiKey = args.key ?? process.env.DEVICE_API_KEY ?? "";
const rawCount = args.count !== undefined ? Number(args.count) : NaN;
const maxCount = Number.isInteger(rawCount) && rawCount > 0 ? rawCount : null;

const intervalMs = mode === "jam" ? 5400 : mode === "exit" ? 4000 : 11000;
const direction = mode === "exit" ? "out" : "in";

console.log(
  `[ParkHust Simulator] Gửi quẹt thẻ (${direction}, source=${source}) tới ${BASE_URL}/api/swipes | parking=${targetParking}${targetGate ? ` | gate=${targetGate}` : ""} | mode=${mode} (${intervalMs}ms/lượt)${maxCount ? ` | count=${maxCount}${apiKey ? " | có x-device-key" : ""}` : apiKey ? " | có x-device-key" : ""}`,
);

let sentCount = 0;

async function sendSwipe() {
  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers["x-device-key"] = apiKey;

  const payload = {
    id: randomUUID(),
    parkingId: targetParking,
    direction,
    source,
    ...(targetGate ? { gateId: targetGate } : {}),
  };

  try {
    const res = await fetch(`${BASE_URL}/api/swipes`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error(`[Lỗi HTTP ${res.status}]`, json.error ?? json);
      return;
    }
    const p = json.parking;
    const free = json.free ?? p?.free;
    const total = json.total ?? p?.total;
    const occupied =
      typeof total === "number" && typeof free === "number"
        ? Math.max(0, total - free)
        : "?";
    const storage = json.storage ?? (json.ok ? "supabase" : "unknown");
    console.log(
      `[${new Date().toLocaleTimeString("vi-VN")}] [OK | ${storage}] ${p?.name ?? targetParking} -> đang gửi ${occupied} xe, còn ${free ?? "?"}/${total ?? "?"} chỗ`,
    );
    if (json.dbError) {
      console.warn(`  [Cảnh báo DB] ${json.dbError}`);
    }
  } catch (err) {
    console.error("[Không kết nối được server]", err.message);
  } finally {
    sentCount++;
  }
}

await sendSwipe();
if (maxCount !== null && sentCount >= maxCount) {
  console.log(`[ParkHust Simulator] Đã gửi đủ ${sentCount} lượt. Kết thúc.`);
  process.exit(0);
}

const timer = setInterval(async () => {
  await sendSwipe();
  if (maxCount !== null && sentCount >= maxCount) {
    clearInterval(timer);
    console.log(`[ParkHust Simulator] Đã gửi đủ ${sentCount} lượt. Kết thúc.`);
  }
}, intervalMs);
