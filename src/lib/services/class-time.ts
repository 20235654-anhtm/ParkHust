// Chức năng 3 – Chọn giờ vào lớp ngay trước và ngay sau lúc này, chỉ trong hôm nay (luôn theo giờ Việt Nam).

import {
  CLASS_START_TIMES,
  DAYS_OFF,
  LATE_GRACE_MINUTES,
  SCHOOL_DAY_END,
} from "@/lib/contracts/class-schedule";

export type ClassTimeOption = {
  /** Ngày + giờ, để giờ đã chọn hôm qua không còn hiệu lực khi web mở qua đêm */
  key: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
  started: boolean;
};

const VIETNAM_CLOCK = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Ngày (YYYY-MM-DD) và giờ (HH:mm) tại Việt Nam */
export function getVietnamDateTime(now: Date): { date: string; time: string } {
  const parts = VIETNAM_CLOCK.formatToParts(now);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${pick("year")}-${pick("month")}-${pick("day")}`,
    time: `${pick("hour")}:${pick("minute")}`,
  };
}

/** Số thứ ISO của một ngày: 1 = thứ Hai … 7 = Chủ nhật */
export function getIsoWeekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
}

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Mốc ngày + giờ này đã tới hoặc đã qua chưa */
export function hasPassed(date: string, time: string, now: Date): boolean {
  const current = getVietnamDateTime(now);
  return `${date}T${time}` <= `${current.date}T${current.time}`;
}

/** Giờ vào lớp trong hôm nay */
export function toClassTimeOption(time: string, now: Date): ClassTimeOption {
  const { date } = getVietnamDateTime(now);
  return { key: `${date}T${time}`, date, time, started: hasPassed(date, time, now) };
}

/** Lớp hôm nay đã bắt đầu quá số phút được coi là đang đi trễ */
export function isLongStarted(classTime: string, now: Date): boolean {
  const { time } = getVietnamDateTime(now);
  return toMinutes(time) - toMinutes(classTime) > LATE_GRACE_MINUTES;
}

/** Các giờ vào lớp hôm nay để hiện trên màn hình (tối đa 2) và giờ được chọn sẵn; hết giờ học thì rỗng */
export function getClassTimeOptions(now: Date): {
  options: ClassTimeOption[];
  defaultKey: string | null;
} {
  const { date, time } = getVietnamDateTime(now);
  if (DAYS_OFF.includes(getIsoWeekday(date)) || time >= SCHOOL_DAY_END) {
    return { options: [], defaultKey: null };
  }

  const today = CLASS_START_TIMES.map((start) => toClassTimeOption(start, now));
  const previous = today.filter((o) => o.started).at(-1);
  const upcoming = today.filter((o) => !o.started);
  if (!previous) return { options: upcoming.slice(0, 2), defaultKey: upcoming[0].key };

  const next = upcoming[0];
  if (!next) return { options: [previous], defaultKey: previous.key };
  return {
    options: [previous, next],
    defaultKey: isLongStarted(previous.time, now) ? next.key : previous.key,
  };
}

function toHalfHourSlot(time: string): string {
  const [h, m] = time.split(":");
  return `${h}:${Number(m) < 30 ? "00" : "30"}:00`;
}

/**
 * Lớp này cần số liệu nào: số hiện tại (lớp đã vào, hoặc sắp vào trong cùng khung nửa giờ)
 * hay dự đoán của đúng thứ và khung giờ đó. Không có giờ vào lớp thì dùng số hiện tại.
 */
export function resolveStatusTarget(
  classDate: string,
  classTime: string | null,
  now: Date,
): { useCurrent: boolean; isoDow: number; halfHourSlot: string } {
  const current = getVietnamDateTime(now);
  const nowSlot = toHalfHourSlot(current.time);
  const classSlot = classTime ? toHalfHourSlot(classTime) : nowSlot;
  const useCurrent =
    !classTime ||
    hasPassed(classDate, classTime, now) ||
    (classDate === current.date && classSlot === nowSlot);

  return useCurrent
    ? { useCurrent, isoDow: getIsoWeekday(current.date), halfHourSlot: nowSlot }
    : { useCurrent, isoDow: getIsoWeekday(classDate), halfHourSlot: classSlot };
}
