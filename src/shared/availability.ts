import { DEFAULT_LANG, dictionaries, type Lang } from "./i18n";

export interface AvailabilityWindow {
  /** 0 = Sunday, 1 = Monday, ... 6 = Saturday (local time in SCHEDULE_TIMEZONE). */
  day: number;
  /** 24h "HH:MM", inclusive start. */
  start: string;
  /** 24h "HH:MM", exclusive end; "24:00" means end of day. */
  end: string;
}

export type AvailabilitySchedule = AvailabilityWindow[];

export const SCHEDULE_TIMEZONE = "Asia/Kathmandu";

export const SCHEDULE_DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const SCHEDULE_DAY_SHORT = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

/**
 * Apply the schedule filter only when it leaves at least this many donors;
 * otherwise every compatible donor stays eligible so schedules never starve
 * an emergency request.
 *
 * 1 is deliberate (reviewed on PR #259): a single in-window donor means
 * schedules are honoured and off-hours donors are not woken, while zero
 * in-window donors falls back to everyone. A higher minimum would discard
 * schedules whenever the compatible pool is small — common for a rare
 * blood group in one district — which is exactly when the fallback
 * matters least and the donor's stated hours matter most.
 */
export const SCHEDULE_MIN_CANDIDATES = 1;

const CLOCK_RE = /^(\d{1,2}):(\d{2})$/;
const MINUTES_PER_DAY = 24 * 60;

export function parseClockTime(value: string, allow24 = false): number | null {
  const match = value.trim().match(CLOCK_RE);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59) return null;
  if (hours === 24 && allow24 && minutes === 0) return MINUTES_PER_DAY;
  if (hours > 23) return null;
  return hours * 60 + minutes;
}

export function formatClockTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function cleanWindow(entry: unknown): AvailabilityWindow | null {
  if (!entry || typeof entry !== "object") return null;
  const record = entry as Record<string, unknown>;
  const day = record.day;
  const start = record.start;
  const end = record.end;
  if (typeof day !== "number" || !Number.isInteger(day) || day < 0 || day > 6) {
    return null;
  }
  if (typeof start !== "string" || typeof end !== "string") return null;
  const startMin = parseClockTime(start);
  const endMin = parseClockTime(end, true);
  if (startMin === null || endMin === null || startMin >= endMin) return null;
  return {
    day,
    start: formatClockTime(startMin),
    end: endMin === MINUTES_PER_DAY ? "24:00" : formatClockTime(endMin),
  };
}

export function sortSchedule(
  schedule: AvailabilitySchedule,
): AvailabilitySchedule {
  return [...schedule].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

/** Strict validation for API input. Returns null when anything is invalid. */
export function validateSchedule(input: unknown): AvailabilitySchedule | null {
  if (!Array.isArray(input)) return null;
  const out: AvailabilitySchedule = [];
  for (const entry of input) {
    const window = cleanWindow(entry);
    if (window === null) return null;
    out.push(window);
  }
  return sortSchedule(out);
}

/** Lenient reading of stored JSON; invalid entries are dropped. */
export function normalizeSchedule(input: unknown): AvailabilitySchedule {
  if (!Array.isArray(input)) return [];
  const out: AvailabilitySchedule = [];
  for (const entry of input) {
    const window = cleanWindow(entry);
    if (window !== null) out.push(window);
  }
  return sortSchedule(out);
}

const WEEKDAY_INDEX: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function weekdayIndex(at: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" })
    .formatToParts(at)
    .find((part) => part.type === "weekday")?.value;
  const key = (name ?? "").slice(0, 3).toLowerCase();
  return WEEKDAY_INDEX[key] ?? -1;
}

function zonedMinutesOfDay(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  let hours = 0;
  let minutes = 0;
  for (const part of parts) {
    if (part.type === "hour") hours = Number(part.value);
    if (part.type === "minute") minutes = Number(part.value);
  }
  if (hours === 24) hours = 0;
  return hours * 60 + minutes;
}

function zonedDayMinutes(at: Date, timeZone: string): { day: number; minutes: number } {
  return {
    day: weekdayIndex(at, timeZone),
    minutes: zonedMinutesOfDay(at, timeZone),
  };
}

/** Does any window in `schedule` cover `at` (default timezone Nepal)? */
export function scheduleCovers(
  schedule: AvailabilitySchedule | null | undefined,
  at: Date,
  timeZone: string = SCHEDULE_TIMEZONE,
): boolean {
  const windows = normalizeSchedule(schedule);
  if (windows.length === 0) return false;
  if (!(at instanceof Date) || Number.isNaN(at.getTime())) return false;
  const { day, minutes } = zonedDayMinutes(at, timeZone);
  if (day < 0) return false;
  for (const window of windows) {
    if (window.day !== day) continue;
    const start = parseClockTime(window.start);
    const end = parseClockTime(window.end, true);
    if (start === null || end === null) continue;
    if (start <= minutes && minutes < end) return true;
  }
  return false;
}

/**
 * Schedule gate for one donor. No schedule means no restriction; a schedule
 * only allows matching inside its windows.
 */
export function schedulePermits(
  schedule: AvailabilitySchedule | null | undefined,
  at: Date,
  timeZone: string = SCHEDULE_TIMEZONE,
): boolean {
  const windows = normalizeSchedule(schedule);
  if (windows.length === 0) return true;
  return scheduleCovers(windows, at, timeZone);
}

/**
 * Keep only items whose schedule permits `at`. When too few remain, return the
 * original list so schedules never leave an emergency request unmatched.
 */
export function applyScheduleFilter<T>(
  items: T[],
  scheduleOf: (item: T) => AvailabilitySchedule | null | undefined,
  at: Date,
  minMatched: number = SCHEDULE_MIN_CANDIDATES,
): T[] {
  if (items.length === 0) return items;
  const matching = items.filter((item) => schedulePermits(scheduleOf(item), at));
  return matching.length >= minMatched && matching.length > 0 ? matching : items;
}

const DAY_ALIASES: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

export function scheduleDayIndex(token: string): number | null {
  const key = token.trim().replace(/\.$/, "").toLowerCase();
  const day = DAY_ALIASES[key];
  return day === undefined ? null : day;
}

function expandDayRange(dayPart: string): number[] | null {
  const trimmed = dayPart.trim();
  const rangeParts = trimmed.split(/\s*-\s*/);
  if (rangeParts.length === 1) {
    const single = scheduleDayIndex(rangeParts[0]);
    return single === null ? null : [single];
  }
  if (rangeParts.length !== 2) return null;
  const fromDay = scheduleDayIndex(rangeParts[0]);
  const toDay = scheduleDayIndex(rangeParts[1]);
  if (fromDay === null || toDay === null) return null;
  const days: number[] = [];
  let cursor = fromDay;
  days.push(cursor);
  while (cursor !== toDay) {
    cursor = (cursor + 1) % 7;
    days.push(cursor);
    if (days.length > 7) return null;
  }
  return days;
}

/**
 * Bot-friendly schedule text. Comma-separated `Day HH:MM-HH:MM` windows;
 * days can be a name or an inclusive range such as `Mon-Fri`. Returns null
 * when nothing valid can be read. `SCHEDULE CLEAR` is handled by callers.
 */
export function parseScheduleText(input: string): AvailabilitySchedule | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const windows: AvailabilitySchedule = [];
  for (const rawSegment of trimmed.split(",")) {
    const segment = rawSegment.trim();
    if (!segment) return null;
    const match = segment.match(
      /^(.+?)\s+(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})$/,
    );
    if (!match) return null;
    const dayPart = match[1];
    const timePart = match[2];
    const timeMatch = timePart.match(
      /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/,
    );
    if (!timeMatch) return null;
    const startMin = parseClockTime(timeMatch[1]);
    const endMin = parseClockTime(timeMatch[2], true);
    if (startMin === null || endMin === null || startMin >= endMin) return null;
    const start = formatClockTime(startMin);
    const end = endMin === MINUTES_PER_DAY ? "24:00" : formatClockTime(endMin);
    const days = expandDayRange(dayPart);
    if (days === null || days.length === 0) return null;
    for (const day of days) windows.push({ day, start, end });
  }
  return sortSchedule(windows);
}

/** Build an ICS calendar file from an availability schedule. */
export function buildAvailabilityIcs(
  schedule: AvailabilitySchedule | null | undefined,
  timeZone: string = SCHEDULE_TIMEZONE,
): string {
  const windows = normalizeSchedule(schedule);
  const dayCodes = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const stamp = formatIcsUtc(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RagatLive//Donor Availability//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    `TZID:${timeZone}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0545",
    "TZOFFSETTO:+0545",
    "TZNAME:NPT",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  windows.forEach((window, index) => {
    const start = window.start.replace(":", "");
    let endDayOffset = 0;
    let end = window.end;
    if (end === "24:00") {
      end = "00:00";
      endDayOffset = 1;
    }
    const endClock = end.replace(":", "");
    const refDate = nextWeekdayDate(window.day, timeZone);
    const endDate = addDays(refDate, endDayOffset);
    lines.push(
      "BEGIN:VEVENT",
      `UID:ragatlive-availability-${window.day}-${start}-${index}@ragatlive`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${timeZone}:${refDate}T${start}00`,
      `DTEND;TZID=${timeZone}:${endDate}T${endClock}00`,
      `RRULE:FREQ=WEEKLY;BYDAY=${dayCodes[window.day]}`,
      "SUMMARY:Available to donate blood",
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export const availabilityToIcs = buildAvailabilityIcs;
export const exportAvailabilityIcs = buildAvailabilityIcs;
export const buildAvailabilityCalendar = buildAvailabilityIcs;

function formatIcsUtc(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function nextWeekdayDate(day: number, timeZone: string): string {
  const now = new Date();
  for (let offset = 0; offset < 8; offset += 1) {
    const candidate = new Date(now.getTime() + offset * 86_400_000);
    if (weekdayIndex(candidate, timeZone) === day) {
      return zonedDate(candidate, timeZone);
    }
  }
  return zonedDate(now, timeZone);
}

function zonedDate(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  let year = "";
  let month = "";
  let day = "";
  for (const part of parts) {
    if (part.type === "year") year = part.value;
    if (part.type === "month") month = part.value;
    if (part.type === "day") day = part.value;
  }
  return `${year}${month}${day}`;
}

function addDays(yyyymmdd: string, days: number): string {
  if (days === 0) return yyyymmdd;
  const year = Number(yyyymmdd.slice(0, 4));
  const month = Number(yyyymmdd.slice(4, 6));
  const day = Number(yyyymmdd.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
}

/** Human-readable schedule summary; empty means no restriction. */
export function formatSchedule(
  schedule: AvailabilitySchedule | null | undefined,
  lang: Lang = DEFAULT_LANG,
): string {
  const windows = normalizeSchedule(schedule);
  const labels = dictionaries[lang].donorForm.schedule;
  if (windows.length === 0) return labels.none;
  return windows
    .map(
      (window) =>
        `${labels.daysShort[window.day]} ${window.start}-${window.end}`,
    )
    .join(", ");
}
