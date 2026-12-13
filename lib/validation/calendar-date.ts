import { z } from "zod";

// Back-filled history starts no earlier than this.
const earliestCalendarDate = "2000-01-01";

// The furthest-ahead time zone is UTC+14, so an admin's today can already be
// tomorrow in UTC. Allowing that much keeps "today" valid everywhere.
const furthestAheadOffsetMs = 14 * 60 * 60 * 1000;

const twoDigits = (value: number) => String(value).padStart(2, "0");

// The UTC day, which is how every date in the app is displayed.
export const calendarDateOf = (date: Date): string =>
  date.toISOString().slice(0, 10);

// The day on the admin's own calendar, for a form's "today".
export const localCalendarDateOf = (date: Date): string =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

const latestCalendarDate = () =>
  calendarDateOf(new Date(Date.now() + furthestAheadOffsetMs));

const startOfCalendarDate = (calendarDate: string) =>
  new Date(`${calendarDate}T00:00:00.000Z`);

export const startOfUtcDay = (date: Date): Date =>
  startOfCalendarDate(calendarDateOf(date));

// A day picked in a date input ("2024-03-05"), today or earlier, read as
// midnight UTC. ISO dates compare correctly as strings. The upper bound
// reads the clock at parse time, in the form and again in the action.
export const pastCalendarDateSchema = (missingMessage: string) =>
  z.iso
    .date({ error: missingMessage, abort: true })
    .refine((calendarDate) => calendarDate >= earliestCalendarDate, {
      error: "Pick a date in 2000 or later.",
    })
    .refine((calendarDate) => calendarDate <= latestCalendarDate(), {
      error: "Pick today or an earlier date.",
    })
    .transform(startOfCalendarDate);
