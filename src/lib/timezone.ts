export const DEFAULT_TIMEZONE = "UTC";

const WALL_CLOCK_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DAY_MS = 86_400_000;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

/** True when the runtime's `Intl.DateTimeFormat` accepts `value` as a `timeZone`. */
export function isValidTimeZone(value: string): boolean {
  if (value === "" || value.trim() !== value) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Returns `value` when `Intl` accepts it, otherwise `UTC`. */
export function resolveTimeZone(value: string | null | undefined): string {
  return typeof value === "string" && isValidTimeZone(value) ? value : DEFAULT_TIMEZONE;
}

/** `UTC` first, then `Intl.supportedValuesOf("timeZone")`, plus `stored` when the list lacks it. */
export function timeZoneOptions(stored?: string): string[] {
  const supported = Intl.supportedValuesOf("timeZone").filter((z) => z !== DEFAULT_TIMEZONE);
  const options = [DEFAULT_TIMEZONE, ...supported];
  if (stored && !options.includes(stored)) {
    options.push(stored);
  }
  return options;
}

function formatterFor(zone: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(zone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(zone, fmt);
  }
  return fmt;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function partsOf(date: Date, zone: string): DateParts {
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of formatterFor(zone).formatToParts(date)) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "month") month = Number(part.value);
    else if (part.type === "day") day = Number(part.value);
    else if (part.type === "hour") hour = Number(part.value);
    else if (part.type === "minute") minute = Number(part.value);
    else if (part.type === "second") second = Number(part.value);
  }
  return { year, month, day, hour, minute, second };
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const pad4 = (n: number) => String(n).padStart(4, "0");

/** Formats an instant as `YYYY-MM-DD` in `timeZone` (falling back to `UTC` if invalid). */
export function formatDate(date: Date, timeZone: string): string {
  const p = partsOf(date, resolveTimeZone(timeZone));
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** Formats an instant as `YYYY-MM-DD HH:mm` in `timeZone` (falling back to `UTC` if invalid). */
export function formatDateTime(date: Date, timeZone: string): string {
  const p = partsOf(date, resolveTimeZone(timeZone));
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** Formats an instant as `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">`. */
export function formatDateTimeInput(date: Date, timeZone: string): string {
  const p = partsOf(date, resolveTimeZone(timeZone));
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** True when `submitted` (`YYYY-MM-DDTHH:mm`) matches `stored` at minute precision in `timeZone`. */
export function matchesStoredMinute(
  submitted: string,
  stored: Date | null,
  timeZone: string,
): boolean {
  return stored !== null && formatDateTimeInput(stored, timeZone) === submitted;
}

function utcMsFromParts(p: DateParts): number {
  const d = new Date(0);
  d.setUTCFullYear(p.year, p.month - 1, p.day);
  d.setUTCHours(p.hour, p.minute, p.second, 0);
  return d.getTime();
}

function offsetMs(instantMs: number, zone: string): number {
  const wallUtc = utcMsFromParts(partsOf(new Date(instantMs), zone));
  return wallUtc - Math.floor(instantMs / 1000) * 1000;
}

/**
 * Converts a strict `YYYY-MM-DDTHH:mm` wall-clock string in `timeZone` to a UTC `Date` using the
 * Temporal `compatible` disambiguation rule: a skipped gap shifts forward by the gap duration, and
 * a repeated hour picks the earlier instant. Returns `null` for malformed or impossible calendar values.
 */
export function wallClockToInstant(value: string, timeZone: string): Date | null {
  const match = WALL_CLOCK_RE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  const probe = new Date(0);
  probe.setUTCFullYear(year, month - 1, day);
  probe.setUTCHours(hour, minute, 0, 0);
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day ||
    probe.getUTCHours() !== hour ||
    probe.getUTCMinutes() !== minute
  ) {
    return null;
  }

  const zone = resolveTimeZone(timeZone);
  const wallUtc = probe.getTime();
  const offsetBefore = offsetMs(wallUtc - 2 * DAY_MS, zone);
  const offsetAfter = offsetMs(wallUtc + 2 * DAY_MS, zone);
  const earlier = wallUtc - offsetBefore;
  const later = wallUtc - offsetAfter;
  const earlierMatches = utcMsFromParts(partsOf(new Date(earlier), zone)) === wallUtc;
  const laterMatches = utcMsFromParts(partsOf(new Date(later), zone)) === wallUtc;

  if (earlierMatches && laterMatches) {
    return new Date(Math.min(earlier, later));
  }
  if (earlierMatches) return new Date(earlier);
  if (laterMatches) return new Date(later);
  return new Date(earlier);
}
