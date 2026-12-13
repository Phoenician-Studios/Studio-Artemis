import { z } from "zod";
import { formatIsoDay } from "@/lib/format/date";

const invalidDayMessage = "Enter a date, like 2026-03-14.";
const futureDayMessage = "Pick today or an earlier day.";

const startOfUtcDay = (day: string) => new Date(`${day}T00:00:00.000Z`);

// Rejects days the calendar doesn't have, like February 30.
const isCalendarDay = (day: string) => {
  const date = startOfUtcDay(day);
  return !Number.isNaN(date.getTime()) && formatIsoDay(date) === day;
};

// ISO days compare in calendar order as plain strings.
const isNotAfterToday = (day: string) => day <= formatIsoDay(new Date());

// A day from a date input, for back-filling a record. Read in UTC, like
// every date the app shows, and never later than today.
export const pastOrTodaySchema = z
  .string({ error: invalidDayMessage })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: invalidDayMessage, abort: true })
  .refine(isCalendarDay, { error: invalidDayMessage, abort: true })
  .refine(isNotAfterToday, { error: futureDayMessage })
  .transform(startOfUtcDay);
