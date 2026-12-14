export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_REGEX = /^(\d{4})-(0[1-9]|1[0-2])$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new Error(`Calendar date does not exist: ${dateStr}`);
  }
  return { year, month, day };
}

export function isValidDateString(dateStr: string): boolean {
  try {
    parseDateParts(dateStr);
    return true;
  } catch {
    return false;
  }
}

export function isValidMonthString(monthStr: string): boolean {
  return MONTH_REGEX.test(monthStr);
}

function parseMonthParts(monthStr: string): { year: number; month: number } {
  const match = MONTH_REGEX.exec(monthStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM month: ${monthStr}`);
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

function formatUtcDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function getTodayDate(tz: string = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Unable to format local date");
  }
  return `${year}-${month}-${day}`;
}

export function getCurrentMonth(tz: string = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  return getTodayDate(tz, now).slice(0, 7);
}

export function addDays(dateStr: string, deltaDays: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatUtcDate(utc);
}

export function getIsoDayOfWeek(dateStr: string): number {
  const { year, month, day } = parseDateParts(dateStr);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dow === 0 ? 7 : dow; // Mon=1 .. Sun=7
}

export type WeekStartDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const DEFAULT_WEEK_START_DAY: WeekStartDay = 1;

export function isValidWeekStartDay(value: unknown): value is WeekStartDay {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 7;
}

export function isWeekStartDay(dateStr: string, weekStartDay: WeekStartDay = DEFAULT_WEEK_START_DAY): boolean {
  return isValidDateString(dateStr) && getIsoDayOfWeek(dateStr) === weekStartDay;
}

export function getWeekStartForDate(dateStr: string, weekStartDay: WeekStartDay = DEFAULT_WEEK_START_DAY): string {
  if (!isValidWeekStartDay(weekStartDay)) throw new Error("Invalid weekStartDay");
  return addDays(dateStr, -((getIsoDayOfWeek(dateStr) - weekStartDay + 7) % 7));
}

export function getWeekEnd(weekStart: string, weekStartDay: WeekStartDay = DEFAULT_WEEK_START_DAY): string {
  if (!isWeekStartDay(weekStart, weekStartDay)) throw new Error("Invalid weekStart");
  return addDays(weekStart, 6);
}

export function shiftWeek(weekStart: string, deltaWeeks: number, weekStartDay: WeekStartDay = DEFAULT_WEEK_START_DAY): string {
  if (!isWeekStartDay(weekStart, weekStartDay)) throw new Error("Invalid weekStart");
  return addDays(weekStart, deltaWeeks * 7);
}

export function isIsoMonday(dateStr: string): boolean {
  return isWeekStartDay(dateStr);
}

export function getWeekStartMonday(dateStr: string): string {
  return getWeekStartForDate(dateStr);
}

export function getWeekEndSunday(weekStart: string): string {
  return getWeekEnd(weekStart);
}

export function getDaysInMonth(monthStr: string): number {
  const { year, month } = parseMonthParts(monthStr);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function shiftMonth(monthStr: string, deltaMonths: number): string {
  const { year, month } = parseMonthParts(monthStr);
  const zeroBased = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = (zeroBased % 12 + 12) % 12 + 1;
  return `${nextYear}-${pad2(nextMonth)}`;
}

export function getMonthDateRange(monthStr: string): { start: string; end: string } {
  const days = getDaysInMonth(monthStr);
  return {
    start: `${monthStr}-01`,
    end: `${monthStr}-${pad2(days)}`,
  };
}

export function clampDueDate(monthStr: string, dueDay: number): string {
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    throw new Error(`dueDay must be an integer 1..31, got ${dueDay}`);
  }
  const daysInMonth = getDaysInMonth(monthStr);
  const clamped = Math.min(dueDay, daysInMonth);
  return `${monthStr}-${pad2(clamped)}`;
}

export function enumerateMonthsInclusive(
  startMonth: string,
  endMonth: string,
  maxMonths: number = 60
): string[] {
  parseMonthParts(startMonth);
  parseMonthParts(endMonth);
  if (startMonth > endMonth) return [];

  const result: string[] = [];
  let cursor = startMonth;
  while (cursor <= endMonth && result.length < maxMonths) {
    result.push(cursor);
    cursor = shiftMonth(cursor, 1);
  }
  return result;
}

export function formatDateShortVi(dateStr: string): string {
  const { month, day } = parseDateParts(dateStr);
  return `${pad2(day)}/${pad2(month)}`;
}

export function formatMonthVi(monthStr: string): string {
  const { year, month } = parseMonthParts(monthStr);
  return `Tháng ${month}/${year}`;
}
