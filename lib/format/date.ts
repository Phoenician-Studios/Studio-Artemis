// UTC, so the server render and the browser agree whatever their time zone.
const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export const formatDate = (date: Date): string => shortDate.format(date);
