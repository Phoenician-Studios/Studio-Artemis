// The studio works from Alabama, so days follow Central time.
const calendarDay = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "America/Chicago",
});

export const formatDate = (date: Date): string => calendarDay.format(date);
