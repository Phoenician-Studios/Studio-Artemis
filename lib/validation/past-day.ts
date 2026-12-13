import { z } from "zod";
import { formatIsoDay } from "@/lib/format/date";

const invalidDayMessage = "Enter a date, like 2026-03-14.";
const futureDayMessage = "Pick today or an earlier day.";
const tooEarlyMessage = "Pick a day in 2000 or later.";

// Back-filled history starts no earlier than this.
const earliestDay = "2000-01-01";

// The furthest-ahead time zone is UTC+14, so an admin's today can already be
// tomorrow in UTC. Allowing that much keeps "today" valid everywhere.
const furthestAheadOffsetMs = 14 * 60 * 60 * 1000;

const twoDigits = (value: number) => String(value).padStart(2, "0");

// The day on the admin's own calendar, for a form's default and its max.
export const localIsoDayOf = (date: Date): string =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

const dayStart = (day: string) => new Date(`${day}T00:00:00.000Z`);

export const startOfUtcDay = (date: Date): Date => dayStart(formatIsoDay(date));

// A picked day carries no time, so a record dated today is stamped now and
// sorts above the day's earlier ones. A past day stays at its midnight.
export const timestampForDay = (day: Date, now: Date): Date =>
  day >= startOfUtcDay(now) ? now : day;

// An unchanged day keeps the stored time, so saving other fields doesn't
// reorder the record among others from that day.
export const movedTimestamp = (stored: Date, day: Date, now: Date): Date =>
  formatIsoDay(stored) === formatIsoDay(day)
    ? stored
    : timestampForDay(day, now);

// Rejects days the calendar doesn't have, like February 30.
const isCalendarDay = (day: string) => {
  const date = dayStart(day);
  return !Number.isNaN(date.getTime()) && formatIsoDay(date) === day;
};

// ISO days compare in calendar order as plain strings. The clock is read at
// parse time, in the form and again in the server action.
const isNotAfterToday = (day: string) =>
  day <= formatIsoDay(new Date(Date.now() + furthestAheadOffsetMs));

// A day from a date input, for back-filling a record. Read as midnight UTC,
// the zone every date the app shows is in, and never later than today in
// any time zone.
export const pastOrTodaySchema = z
  .string({ error: invalidDayMessage })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: invalidDayMessage, abort: true })
  .refine(isCalendarDay, { error: invalidDayMessage, abort: true })
  .refine((day) => day >= earliestDay, { error: tooEarlyMessage })
  .refine(isNotAfterToday, { error: futureDayMessage })
  .transform(dayStart);
