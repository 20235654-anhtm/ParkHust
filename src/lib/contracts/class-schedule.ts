// Chức năng 3 – Lịch tiết học của trường. Nơi duy nhất khai báo giờ học, dùng chung cho cả web.

export const CLASS_PERIODS = [
  { session: "Sáng", period: 1, start: "06:45", end: "07:30" },
  { session: "Sáng", period: 2, start: "07:30", end: "08:15" },
  { session: "Sáng", period: 3, start: "08:25", end: "09:10" },
  { session: "Sáng", period: 4, start: "09:20", end: "10:05" },
  { session: "Sáng", period: 5, start: "10:15", end: "11:00" },
  { session: "Sáng", period: 6, start: "11:00", end: "11:45" },
  { session: "Chiều", period: 1, start: "12:30", end: "13:15" },
  { session: "Chiều", period: 2, start: "13:15", end: "14:00" },
  { session: "Chiều", period: 3, start: "14:10", end: "14:55" },
  { session: "Chiều", period: 4, start: "15:05", end: "15:50" },
  { session: "Chiều", period: 5, start: "16:00", end: "16:45" },
  { session: "Chiều", period: 6, start: "16:45", end: "17:30" },
] as const;

/** Tiết 2 và tiết 6 học liền với tiết trước nên không có lớp nào bắt đầu từ đó */
const CONTINUED_PERIODS: readonly number[] = [2, 6];

/** 8 giờ vào lớp trong ngày, từ sớm đến muộn */
export const CLASS_START_TIMES: string[] = CLASS_PERIODS.filter(
  (p) => !CONTINUED_PERIODS.includes(p.period),
).map((p) => p.start);

/** Giờ tan tiết cuối cùng trong ngày */
export const SCHOOL_DAY_END: string = CLASS_PERIODS[CLASS_PERIODS.length - 1].end;

/** Trong khoảng này sau giờ vào lớp, coi người mở web là đang đi trễ lớp đó */
export const LATE_GRACE_MINUTES = 10;

/** Ngày nghỉ theo số thứ ISO (1 = thứ Hai … 7 = Chủ nhật) */
export const DAYS_OFF: readonly number[] = [7];
