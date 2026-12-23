// UTC, so the server render and the browser agree whatever their time zone.
const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export const formatDate = (date: Date): string => shortDate.format(date);

const longDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export const formatLongDate = (date: Date): string => longDate.format(date);

const shortDateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

export const formatDateTime = (date: Date): string =>
  shortDateTime.format(date);

// YYYY-MM-DD in UTC: what a date input holds, and the day formatDate shows.
export const formatIsoDay = (date: Date): string =>
  date.toISOString().slice(0, 10);
