// Chức năng 3 – Chọn 2 giờ vào lớp ngay trước và ngay sau thời điểm hiện tại (luôn theo giờ Việt Nam).

import {
  CLASS_START_TIMES,
  DAYS_OFF,
  LATE_GRACE_MINUTES,
  SCHOOL_DAY_END,
} from "@/lib/contracts/class-schedule";

export type ClassTimeOption = {
  /** Ngày + giờ, để không lẫn 06:45 hôm nay với 06:45 ngày mai */
  key: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
  /** "đã vào" | "sắp tới" | "ngày mai" | "thứ Hai" */
  note: string;
  started: boolean;
  isToday: boolean;
};

const WEEKDAY_LABELS = [
  "thứ Hai",
  "thứ Ba",
  "thứ Tư",
  "thứ Năm",
  "thứ Sáu",
  "thứ Bảy",
  "Chủ nhật",
];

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

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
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

/** Ngày học kế tiếp sau ngày này, bỏ qua ngày nghỉ */
function getNextSchoolDate(date: string): string {
  let next = addDays(date, 1);
  while (DAYS_OFF.includes(getIsoWeekday(next))) next = addDays(next, 1);
  return next;
}

/** Thông tin hiển thị của một giờ vào lớp, từ khóa "YYYY-MM-DDTHH:mm" */
export function toClassTimeOption(key: string, now: Date): ClassTimeOption {
  const [date, time] = key.split("T");
  const today = getVietnamDateTime(now).date;
  const started = hasPassed(date, time, now);
  let note = WEEKDAY_LABELS[getIsoWeekday(date) - 1];
  if (started) note = "đã vào";
  else if (date === today) note = "sắp tới";
  else if (date === addDays(today, 1)) note = "ngày mai";
  return { key, date, time, note, started, isToday: date === today };
}

/** Hai giờ vào lớp để hiện trên màn hình và giờ được chọn sẵn */
export function getClassTimeOptions(now: Date): {
  options: ClassTimeOption[];
  defaultKey: string;
} {
  const { date: today, time } = getVietnamDateTime(now);
  const nextDate = getNextSchoolDate(today);
  const schoolIsOver =
    DAYS_OFF.includes(getIsoWeekday(today)) || time >= SCHOOL_DAY_END;

  const optionsOn = (date: string) =>
    CLASS_START_TIMES.map((start) => toClassTimeOption(`${date}T${start}`, now));
  const todayOptions = schoolIsOver ? [] : optionsOn(today);
  const previous = todayOptions.filter((o) => o.started).at(-1);
  const upcoming = [
    ...todayOptions.filter((o) => !o.started),
    ...optionsOn(nextDate),
  ];

  if (!previous) {
    return { options: upcoming.slice(0, 2), defaultKey: upcoming[0].key };
  }
  const justStarted =
    toMinutes(time) - toMinutes(previous.time) <= LATE_GRACE_MINUTES;
  return {
    options: [previous, upcoming[0]],
    defaultKey: justStarted ? previous.key : upcoming[0].key,
  };
}

/**
 * Khóa cho giờ người dùng tự nhập (HH:mm): giờ chưa tới hoặc mới qua ít phút thì là hôm nay,
 * đã qua lâu thì hiểu là ngày học kế tiếp.
 */
export function toCustomClassKey(inputTime: string, now: Date): string {
  const { date: today, time } = getVietnamDateTime(now);
  const isToday = toMinutes(time) - toMinutes(inputTime) <= LATE_GRACE_MINUTES;
  return `${isToday ? today : getNextSchoolDate(today)}T${inputTime}`;
}

function toHalfHourSlot(time: string): string {
  const [h, m] = time.split(":");
  return `${h}:${Number(m) < 30 ? "00" : "30"}:00`;
}

/**
 * Lớp này cần số liệu nào: số hiện tại (lớp đã vào, hoặc sắp vào trong cùng khung nửa giờ)
 * hay dự đoán của đúng thứ và khung giờ đó.
 */
export function resolveStatusTarget(
  classDate: string,
  classTime: string,
  now: Date,
): { useCurrent: boolean; isoDow: number; halfHourSlot: string } {
  const current = getVietnamDateTime(now);
  const nowSlot = toHalfHourSlot(current.time);
  const classSlot = toHalfHourSlot(classTime);
  const useCurrent =
    hasPassed(classDate, classTime, now) ||
    (classDate === current.date && classSlot === nowSlot);

  return useCurrent
    ? { useCurrent, isoDow: getIsoWeekday(current.date), halfHourSlot: nowSlot }
    : { useCurrent, isoDow: getIsoWeekday(classDate), halfHourSlot: classSlot };
}
