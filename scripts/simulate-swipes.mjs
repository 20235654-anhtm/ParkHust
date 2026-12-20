// Script giả lập thiết bị quẹt thẻ ở cổng nhà xe gửi trực tiếp vào POST /api/swipes.
// Chạy khi đang mở `npm run dev`:
//   node scripts/simulate-swipes.mjs
// Hoặc truyền nhà xe muốn test gây tắc cổng:
//   node scripts/simulate-swipes.mjs --parking=c --mode=jam

const BASE_URL = process.env.PARKHUST_URL ?? "http://localhost:3000";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.slice(2).split("=");
      return [k, v ?? "true"];
    }),
);

const targetParking = args.parking ?? "c5";
const mode = args.mode ?? "normal"; // "normal" | "jam" | "exit"
const intervalMs = mode === "jam" ? 5400 : mode === "exit" ? 4000 : 11000;
const direction = mode === "exit" ? "out" : "in";

console.log(
  `[ParkHust Simulator] Gửi sự kiện quẹt thẻ (${direction}) tới ${BASE_URL}/api/swipes | parking=${targetParking} | mode=${mode} (${intervalMs}ms/lượt)`,
);

async function sendSwipe() {
  try {
    const res = await fetch(`${BASE_URL}/api/swipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parkingId: targetParking,
        direction,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      console.error("[Lỗi]", json);
      return;
    }
    const p = json.parking;
    console.log(
      `[${new Date().toLocaleTimeString("vi-VN")}] ${p.name} -> trạng thái=${p.status}, còn ${p.free}/${p.total} chỗ, cổng: ${p.gateSummary}`,
    );
  } catch (err) {
    console.error("[Không kết nối được server]", err.message);
  }
}

await sendSwipe();
setInterval(sendSwipe, intervalMs);
