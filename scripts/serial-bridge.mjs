// Cầu nối USB Serial (Arduino Uno) -> HTTP POST /api/swipes của ParkHust.
// Chạy khi đang mở `npm run dev` (nhớ đóng Serial Monitor trong Arduino IDE trước):
//   npm run bridge
// Hoặc chỉ định cổng COM và địa chỉ server:
//   npm run bridge -- --port=COM3 --url=http://localhost:3000
//   node scripts/serial-bridge.mjs --list

import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { SerialPort } from "serialport";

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
const BAUD_RATE = Number(args.baud ?? process.env.ARDUINO_BAUD ?? 115200);
const DEVICE_API_KEY = args.key ?? process.env.DEVICE_API_KEY ?? "";
const EXPLICIT_PORT = args.port ?? process.env.ARDUINO_PORT ?? "";
const OVERRIDE_PARKING = args.parking
  ? String(args.parking).trim().toLowerCase()
  : "";
const OVERRIDE_GATE = args.gate ? String(args.gate).trim() : "";
const LIST_ONLY = args.list === "true";

const ARDUINO_PORT_PATTERN =
  /arduino|ch340|ch341|wch|usb-serial|cp210|ftdi|usb serial/i;

const RETRY_DELAYS_MS = [1000, 2000, 4000];

function normalizeGateId(parkingId, rawGate) {
  if (!rawGate || rawGate === "gate-1") return `${parkingId}-main`;
  const gate = String(rawGate).trim();
  if (gate === "b-sub") return "b-side";
  return gate;
}

function formatPortInfo(port) {
  const details = [port.manufacturer, port.friendlyName, port.pnpId]
    .filter(Boolean)
    .join(" | ");
  return `  - ${port.path}${details ? ` (${details})` : ""}`;
}

async function resolvePortPath() {
  const ports = await SerialPort.list();

  if (LIST_ONLY) {
    if (ports.length === 0) {
      console.log("[ParkHust Bridge] Không tìm thấy cổng Serial/COM nào.");
    } else {
      console.log("[ParkHust Bridge] Các cổng Serial đang có:");
      for (const port of ports) console.log(formatPortInfo(port));
    }
    return null;
  }

  if (EXPLICIT_PORT) return EXPLICIT_PORT;

  if (ports.length === 0) {
    console.error(
      "[ParkHust Bridge] Chưa thấy Arduino cắm vào máy tính (không có cổng COM nào).",
    );
    console.error(
      "  Kiểm tra cáp USB và Device Manager -> Ports (COM & LPT), hoặc truyền thủ công: npm run bridge -- --port=COM3",
    );
    process.exitCode = 1;
    return null;
  }

  const matched = ports.filter((p) => {
    const label = [p.manufacturer, p.friendlyName, p.pnpId].filter(Boolean).join(" ");
    return ARDUINO_PORT_PATTERN.test(label);
  });

  if (matched.length === 1) return matched[0].path;
  if (ports.length === 1) return ports[0].path;

  console.error(
    "[ParkHust Bridge] Có nhiều cổng Serial, không tự chọn được. Vui lòng chạy lại với --port=COMx:",
  );
  for (const port of ports) console.log(formatPortInfo(port));
  console.error("  Ví dụ: npm run bridge -- --port=COM3");
  process.exitCode = 1;
  return null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const queue = [];
let workerRunning = false;

async function postSwipeWithRetry(payload) {
  const headers = { "Content-Type": "application/json" };
  if (DEVICE_API_KEY) headers["x-device-key"] = DEVICE_API_KEY;

  const body = JSON.stringify({
    id: payload.id,
    parkingId: payload.parkingId,
    gateId: payload.gateId,
    direction: payload.direction,
    source: "device",
  });

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const res = await fetch(`${BASE_URL}/api/swipes`, {
        method: "POST",
        headers,
        body,
      });
      const json = await res.json().catch(() => ({}));

      if (res.ok) {
        const p = json.parking;
        const free = json.free ?? p?.free;
        const total = json.total ?? p?.total;
        const occupied =
          typeof total === "number" && typeof free === "number"
            ? Math.max(0, total - free)
            : "?";
        const storage = json.storage ?? (json.ok ? "supabase" : "unknown");
        const timeStr = new Date().toLocaleTimeString("vi-VN");
        console.log(
          `[${timeStr}] [OK | ${storage}] ${payload.direction.toUpperCase()} | ${payload.gateId} | UID=${payload.uid ?? "?"} -> ${p?.name ?? payload.parkingId}: đang gửi ${occupied} xe, còn ${free ?? "?"}/${total ?? "?"} chỗ`,
        );
        if (json.dbError) {
          console.warn(`  [Cảnh báo DB] ${json.dbError}`);
        }
        return;
      }

      // Lỗi 4xx không retry (sai khóa, sai mã cổng/nhà xe)
      if (res.status >= 400 && res.status < 500) {
        console.error(`[Lỗi API ${res.status}]`, json.error ?? json);
        return;
      }

      throw new Error(`HTTP ${res.status}: ${json.error ?? "Server error"}`);
    } catch (err) {
      if (attempt < RETRY_DELAYS_MS.length) {
        const delayMs = RETRY_DELAYS_MS[attempt];
        console.warn(
          `[Gửi lỗi, thử lại sau ${delayMs / 1000}s] ${err.message}`,
        );
        await sleep(delayMs);
      } else {
        console.error(
          `[Bỏ cuộc sau ${RETRY_DELAYS_MS.length + 1} lần thử] id=${payload.id}:`,
          err.message,
        );
      }
    }
  }
}

async function drainQueue() {
  if (workerRunning) return;
  workerRunning = true;
  while (queue.length > 0) {
    const item = queue.shift();
    await postSwipeWithRetry(item);
  }
  workerRunning = false;
}

function handleLine(rawLine) {
  const line = rawLine.trim();
  if (!line) return;

  if (!line.startsWith("{")) {
    console.log(`[Arduino] ${line}`);
    return;
  }

  let data;
  try {
    data = JSON.parse(line);
  } catch {
    console.log(`[Arduino] ${line}`);
    return;
  }

  if (data?.event !== "swipe") return;

  if (data.accepted !== true) {
    console.log(
      `[Arduino] Từ chối quẹt (${data.reason || "rejected"}) — không gửi API`,
    );
    return;
  }

  const parkingId =
    OVERRIDE_PARKING || String(data.parking || "c5").trim().toLowerCase();
  const gateId =
    OVERRIDE_GATE ||
    normalizeGateId(parkingId, OVERRIDE_PARKING ? "" : data.gate);
  const direction = String(data.direction || "").trim().toLowerCase();
  if (direction !== "in" && direction !== "out") {
    console.warn(`[Arduino] Bỏ qua direction không hợp lệ: ${data.direction}`);
    return;
  }

  queue.push({
    id: randomUUID(),
    parkingId,
    gateId,
    direction,
    uid: data.uid ? String(data.uid) : null,
  });
  void drainQueue();
}

const portPath = await resolvePortPath();
if (!portPath) {
  process.exit(process.exitCode ?? 0);
}

console.log(
  `[ParkHust Bridge] Mở ${portPath} (${BAUD_RATE} baud) -> ${BASE_URL}/api/swipes${DEVICE_API_KEY ? " (có x-device-key)" : ""}`,
);

const port = new SerialPort({
  path: portPath,
  baudRate: BAUD_RATE,
  autoOpen: true,
});

let buffer = "";
port.on("data", (chunk) => {
  buffer += chunk.toString("utf8");
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";
  for (const line of lines) handleLine(line.replace(/\r$/, ""));
});

port.on("open", () => {
  console.log(
    `[ParkHust Bridge] Đã kết nối ${portPath}. Đang chờ sự kiện quẹt thẻ (Ctrl+C để dừng)...`,
  );
  console.log(
    "[ParkHust Bridge] Lệnh gửi xuống Arduino: t=quẹt giả lập | i=IN | o=OUT | r=reset | ?=trạng thái",
  );
});

const rl = createInterface({ input: process.stdin });
rl.on("line", (input) => {
  const cmd = input.trim();
  if (!cmd || !port.isOpen) return;
  port.write(`${cmd}\n`, (err) => {
    if (err) {
      console.error(`[Lỗi gửi lệnh '${cmd}'] ${err.message}`);
    }
  });
});

port.on("error", (err) => {
  console.error(`[Lỗi cổng Serial ${portPath}] ${err.message}`);
  if (/access denied|cannot open|busy/i.test(err.message)) {
    console.error(
      "  Gợi ý: hãy đóng Serial Monitor trong Arduino IDE rồi chạy lại lệnh này.",
    );
  }
  process.exitCode = 1;
});

port.on("close", () => {
  console.log("[ParkHust Bridge] Đã đóng cổng Serial.");
});

process.on("SIGINT", () => {
  console.log("\n[ParkHust Bridge] Đang dừng...");
  rl.close();
  if (port.isOpen) {
    port.close(() => process.exit(0));
  } else {
    process.exit(0);
  }
});
