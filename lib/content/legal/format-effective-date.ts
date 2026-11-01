const effectiveDateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  // ISO dates parse as UTC midnight; formatting in UTC keeps the same day.
  timeZone: "UTC",
});

export const formatEffectiveDate = (isoDate: string) =>
  effectiveDateFormat.format(new Date(isoDate));
