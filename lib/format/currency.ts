const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const withCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// Amounts are stored in cents, as Stripe reports them.
export const formatUsd = (cents: number): string =>
  cents % 100 === 0
    ? wholeDollars.format(cents / 100)
    : withCents.format(cents / 100);
