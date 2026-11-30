import type { PaymentRequestItem } from "@/lib/types/models";

// One line for a request in lists, banners and the client's receipt; the
// request's own page lists every service.
export const describePaymentRequest = ([
  first,
  ...rest
]: readonly PaymentRequestItem[]): string => {
  const name = first?.description ?? "Services";
  if (rest.length === 0) return name;
  const services = rest.length === 1 ? "service" : "services";
  return `${name} and ${rest.length} more ${services}`;
};
