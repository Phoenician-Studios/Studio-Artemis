// Formats an E.164 number for reading. Only North American numbers get the
// familiar grouping; anything else is shown as dialed.
export const formatPhoneNumber = (e164: string) => {
  const northAmerican = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (!northAmerican) return e164;
  const [, area, exchange, line] = northAmerican;
  return `+1 (${area}) ${exchange}-${line}`;
};

export const telHref = (e164: string) => `tel:${e164}`;
