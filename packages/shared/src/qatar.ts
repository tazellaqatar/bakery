/**
 * Qatar time helpers. Asia/Qatar is UTC+3 all year (no daylight saving), so a
 * fixed offset works on every runtime - Node, browsers and Hermes alike.
 */

const QATAR_OFFSET_MS = 3 * 60 * 60 * 1000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseKey(key: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function formatKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

/** YYYY-MM-DD for an instant, as seen in Doha. */
export function qatarDateKey(value: Date | string | number = new Date()): string {
  const shifted = new Date(toDate(value).getTime() + QATAR_OFFSET_MS);
  return formatKey(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate()
  );
}

export function qatarTodayKey(now: Date = new Date()): string {
  return qatarDateKey(now);
}

/** Adds (or subtracts) whole days to a YYYY-MM-DD key. */
export function addDaysKey(key: string, days: number): string {
  const parts = parseKey(key);
  if (!parts) return key;
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return formatKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** 0 = Sunday ... 6 = Saturday for a YYYY-MM-DD key. */
export function weekdayOfKey(key: string): number {
  const parts = parseKey(key);
  if (!parts) return new Date().getDay();
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay();
}

/** "Today", "Tomorrow", "Yesterday", or "Sat, 20 Dec". */
export function qatarDayLabel(key: string, now: Date = new Date()): string {
  const today = qatarTodayKey(now);
  if (key === today) return "Today";
  if (key === addDaysKey(today, 1)) return "Tomorrow";
  if (key === addDaysKey(today, -1)) return "Yesterday";
  return qatarShortDate(key);
}

/** "Today", "Tomorrow", "Day after tomorrow", then a short date for an offset. */
export function qatarOffsetLabel(offset: number, now: Date = new Date()): string {
  const key = addDaysKey(qatarTodayKey(now), offset);
  if (offset === 0) return "Today";
  if (offset === 1) return "Tomorrow";
  if (offset === 2) return "Day after tomorrow";
  return qatarShortDate(key);
}

/** "Sat, 20 Dec" for a YYYY-MM-DD key. */
export function qatarShortDate(key: string): string {
  const parts = parseKey(key);
  if (!parts) return key;
  const [year, month, day] = parts;
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}, ${day} ${MONTHS[month - 1].slice(0, 3)}`;
}

/** "Friday, 20 December 2026" for a YYYY-MM-DD key. */
export function qatarLongDate(key: string): string {
  const parts = parseKey(key);
  if (!parts) return key;
  const [year, month, day] = parts;
  const weekday = WEEKDAYS_LONG[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}, ${day} ${MONTHS[month - 1]} ${year}`;
}

/** Clock time in Doha, e.g. "9:05 pm" or "9:05 PM". */
export function qatarTimeLabel(
  value: Date | string | number = new Date(),
  options: { seconds?: boolean; uppercase?: boolean } = {}
): string {
  const shifted = new Date(toDate(value).getTime() + QATAR_OFFSET_MS);
  const hours24 = shifted.getUTCHours();
  const minutes = String(shifted.getUTCMinutes()).padStart(2, "0");
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const seconds = options.seconds ? `:${String(shifted.getUTCSeconds()).padStart(2, "0")}` : "";
  return `${hours}:${minutes}${seconds} ${options.uppercase === false ? suffix.toLowerCase() : suffix}`;
}

/** Hour of day (0-23) in Doha for an instant. */
export function qatarHour(value: Date | string | number = new Date()): number {
  return new Date(toDate(value).getTime() + QATAR_OFFSET_MS).getUTCHours();
}

/** Minutes since midnight (0-1439) in Doha for an instant. */
export function qatarMinutesOfDay(value: Date | string | number = new Date()): number {
  const shifted = new Date(toDate(value).getTime() + QATAR_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

/**
 * Qatar mobile numbers are +974 followed by 8 digits starting 3, 5, 6 or 7.
 * Accepts "+974 5555 1234", "00974...", "974..." or the bare 8 digits and
 * returns "+974 5555 1234"; null when it is not a Qatar mobile number.
 */
export function normalizeQatarPhone(value: string): string | null {
  const digits = (value || "").replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("00974")) local = local.slice(5);
  else if (local.startsWith("974")) local = local.slice(3);
  if (!/^[3567]\d{7}$/.test(local)) return null;
  return `+974 ${local.slice(0, 4)} ${local.slice(4)}`;
}

/** Milliseconds at Doha midnight for the day containing `value`. */
export function qatarStartOfDay(value: Date | string | number = new Date()): Date {
  const shifted = new Date(toDate(value).getTime() + QATAR_OFFSET_MS);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) -
      QATAR_OFFSET_MS
  );
}

/** Resolves the order day (YYYY-MM-DD, Doha) from client input. */
export function resolveFulfillmentDateKey(
  input: { fulfillmentDate?: string | null; day?: string | null },
  now: Date = new Date()
): string {
  const explicit = (input.fulfillmentDate || "").trim();
  if (parseKey(explicit)) return explicit;
  const today = qatarTodayKey(now);
  const day = (input.day || "").trim().toLowerCase();
  if (day === "tomorrow") return addDaysKey(today, 1);
  if (day === "today" || !day) return today;
  return today;
}

/** Days between two YYYY-MM-DD keys (b - a). */
export function daysBetweenKeys(a: string, b: string): number {
  const pa = parseKey(a);
  const pb = parseKey(b);
  if (!pa || !pb) return 0;
  const ta = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const tb = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((tb - ta) / 86_400_000);
}
