// Custom date window of the admin overview. Days are India days ("YYYY-MM-DD"), both included, the
// same as the backend reads them. Keep MAX_CUSTOM_RANGE_DAYS the same as the backend's limit.
export const MAX_CUSTOM_RANGE_DAYS = 366;

export interface CustomRange {
  from: string;
  to: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The India calendar day of an instant, "YYYY-MM-DD". */
export function istDay(instant: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** A day moved by whole days. Works on the UTC calendar, which has no daylight saving to trip on. */
export function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function isRealDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  const year = parsed.getUTCFullYear();
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && year >= 2000 && year <= 2100;
}

/**
 * Why a pair of days cannot be sent, or null when it can. Empty strings (a cleared box, or one still
 * being typed) are "not chosen yet" and return a message, so nothing is asked of the server.
 */
export function customRangeProblem(from: string, to: string, today: string = istDay()): string | null {
  if (!from || !to) return "Choose both days";
  if (!isRealDay(from) || !isRealDay(to)) return "Choose real days from the year 2000";
  if (from > to) return "The first day is after the last day";
  if (to > today) return "The last day cannot be in the future";
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS + 1;
  if (days > MAX_CUSTOM_RANGE_DAYS) return `Choose at most ${MAX_CUSTOM_RANGE_DAYS} days at a time`;
  return null;
}

/** "1 Feb 2027 to 3 Feb 2027", or "3 Feb 2027" for a single day. */
export function formatCustomRange({ from, to }: CustomRange): string {
  const show = (day: string) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(
      new Date(`${day}T00:00:00Z`)
    );
  return from === to ? show(from) : `${show(from)} to ${show(to)}`;
}

/** The window the Custom button starts from: the 30 days up to today, which is what the page opens on. */
export function defaultCustomRange(today: string = istDay()): CustomRange {
  return { from: shiftDay(today, -29), to: today };
}
