/**
 * Date/time helpers. All scheduling data uses Europe/Helsinki wall-clock
 * values stored as strings ("YYYY-MM-DD", "HH:mm"). Calendar arithmetic is
 * done in UTC on those strings so it is independent of the host timezone.
 */
import type { HHMM, ISODate } from "./types";

export const TIMEZONE = "Europe/Helsinki";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

/** Helsinki calendar date + time for a given instant (defaults to now). */
export function helsinkiNow(instant: Date = new Date()): { date: ISODate; time: HHMM } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

export function helsinkiToday(instant: Date = new Date()): ISODate {
  return helsinkiNow(instant).date;
}

function toUTC(date: ISODate): Date {
  return new Date(`${date}T00:00:00Z`);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: ISODate): number {
  const day = toUTC(date).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Monday..Sunday (inclusive) of the week containing `date`. */
export function weekRange(date: ISODate): { start: ISODate; end: ISODate } {
  const start = addDays(date, 1 - isoWeekday(date));
  return { start, end: addDays(start, 6) };
}

export function isDateInRange(date: ISODate, start: ISODate, end: ISODate): boolean {
  return date >= start && date <= end;
}

export function timeToMinutes(time: HHMM): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Duration between two same-day times in hours (0 if end <= start). */
export function spanHours(start: HHMM, end: HHMM): number {
  return Math.max(0, (timeToMinutes(end) - timeToMinutes(start)) / 60);
}

/** Half-open interval overlap: [aStart, aEnd) vs [bStart, bEnd). */
export function timesOverlap(aStart: HHMM, aEnd: HHMM, bStart: HHMM, bEnd: HHMM): boolean {
  return timeToMinutes(aStart) < timeToMinutes(bEnd) && timeToMinutes(bStart) < timeToMinutes(aEnd);
}

/** ISO 8601 week number. */
export function isoWeekNumber(date: ISODate): number {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + 4 - isoWeekday(date));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

// ---- Finnish formatting -----------------------------------------------------

/** 28.11.2026 */
export function formatDateFi(date: ISODate): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d}.${m}.${y}`;
}

const WEEKDAYS_FI = ["maanantai", "tiistai", "keskiviikko", "torstai", "perjantai", "lauantai", "sunnuntai"];
const WEEKDAYS_SHORT_FI = ["ma", "ti", "ke", "to", "pe", "la", "su"];

/** "lauantai 28.11.2026" */
export function formatDateLongFi(date: ISODate): string {
  return `${WEEKDAYS_FI[isoWeekday(date) - 1]} ${formatDateFi(date)}`;
}

/** "la 28.11." */
export function formatDateShortFi(date: ISODate): string {
  const [, m, d] = date.split("-").map(Number);
  return `${WEEKDAYS_SHORT_FI[isoWeekday(date) - 1]} ${d}.${m}.`;
}

export function formatDateRangeFi(start: ISODate, end: ISODate): string {
  return start === end ? formatDateFi(start) : `${formatDateFi(start)} – ${formatDateFi(end)}`;
}

/** 7,5 h */
export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return `${rounded.toLocaleString("fi-FI", { maximumFractionDigits: 2 })} h`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "–";
  return `${Math.round(value)} %`;
}
