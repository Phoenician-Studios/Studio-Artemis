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

// Stripe amounts are in the currency's minor unit: cents for EUR, whole yen
// for JPY. Intl knows how many decimals each currency uses.
export const formatMoney = (amount: number, currency: string): string => {
  const code = currency.toUpperCase();
  if (code === "USD") return formatUsd(amount);

  const format = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
  });
  const decimals = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(amount / 10 ** decimals);
};
