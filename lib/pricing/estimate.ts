import {
  extraPagePriceCents,
  includedPages,
  monthlyItemIds,
  monthlyItems,
  oneTimeItemIds,
  oneTimeItems,
  packageItemIds,
  packagePriceCents,
  type PriceItem,
  type PriceItemId,
} from "@/lib/content/price-list";
import { formatUsd } from "@/lib/format/currency";
import type {
  AddOnId,
  PriceSelection,
  StartingPointId,
} from "@/lib/pricing/price-selection";
import type { ServiceId } from "@/lib/types/models";

export const startingPointNames: Record<StartingPointId, string> = {
  "google-business": "Google Business",
  package: "Complete package",
  website: "Marketing website",
};

export const startingPointPriceCents: Record<StartingPointId, number> = {
  "google-business": oneTimeItems["google-business"].priceCents,
  package: packagePriceCents,
  website: oneTimeItems.website.priceCents,
};

export type PriceItemState =
  | "included"
  | "with-every-site"
  | "in-care-pro"
  | "needs-website"
  | "added"
  | "available";

/** What the visitor can undo from a line of the price. */
export type RemovablePart = AddOnId | "extra-pages";

export type PriceLine = {
  name: string;
  amount: string;
  cents: number;
  /** The exact price depends on the job. */
  isFrom?: boolean;
  /** Unset for the starting point and hosting, which can't be taken out. */
  removes?: RemovablePart;
};

export type PriceEstimate = {
  oneTimeCents: number;
  monthlyCents: number;
  oneTimeLines: readonly PriceLine[];
  monthlyLines: readonly PriceLine[];
};

const allItems: readonly PriceItem[] = [
  ...oneTimeItemIds.map((id) => oneTimeItems[id]),
  ...monthlyItemIds.map((id) => monthlyItems[id]),
];

export const isInStart = ({ start }: PriceSelection, id: PriceItemId) =>
  start === "package"
    ? packageItemIds.some((packageId) => packageId === id)
    : start === id;

export const isPicked = ({ addOns }: PriceSelection, id: PriceItemId) =>
  addOns.some((addOn) => addOn === id);

export const hasWebsite = (selection: PriceSelection) =>
  isInStart(selection, "website") || isPicked(selection, "website");

const hostingState = (selection: PriceSelection): PriceItemState => {
  if (!hasWebsite(selection)) return "needs-website";
  return isPicked(selection, "care-pro") ? "in-care-pro" : "with-every-site";
};

export const priceItemState = (
  selection: PriceSelection,
  { id, needsWebsite }: PriceItem,
): PriceItemState => {
  if (id === "hosting") return hostingState(selection);
  if (isInStart(selection, id)) return "included";
  // A pick that needs a website waits, unpriced, until there is one again.
  if (needsWebsite && !hasWebsite(selection)) return "needs-website";
  return isPicked(selection, id) ? "added" : "available";
};

const isCharged = (selection: PriceSelection) => (item: PriceItem) => {
  const state = priceItemState(selection, item);
  return state === "added" || state === "with-every-site";
};

export const extraPageCount = (selection: PriceSelection) =>
  hasWebsite(selection) ? selection.pages - includedPages : 0;

export const oneTimePrice = ({ priceCents, isFrom }: PriceItem) =>
  `${isFrom ? "from " : ""}${formatUsd(priceCents)}`;

export const monthlyPrice = (cents: number) => `${formatUsd(cents)}/mo`;

const removablePart = ({ id }: PriceItem): RemovablePart | undefined =>
  id === "hosting" ? undefined : id;

const extraPageLines = (count: number): readonly PriceLine[] =>
  count === 0
    ? []
    : [
        {
          name: count === 1 ? "1 extra page" : `${count} extra pages`,
          amount: formatUsd(count * extraPagePriceCents),
          cents: count * extraPagePriceCents,
          removes: "extra-pages",
        },
      ];

const setupLines = (items: readonly PriceItem[]): readonly PriceLine[] =>
  items.flatMap((item) =>
    item.setupCents === undefined
      ? []
      : [
          {
            name: `${item.name} setup`,
            amount: formatUsd(item.setupCents),
            cents: item.setupCents,
            removes: removablePart(item),
          },
        ],
  );

export const sumCents = (amounts: readonly number[]) =>
  amounts.reduce((sum, amount) => sum + amount, 0);

export const estimatePrice = (selection: PriceSelection): PriceEstimate => {
  const { start } = selection;
  const extraPages = extraPageCount(selection);
  const oneTime = oneTimeItemIds
    .map((id) => oneTimeItems[id])
    .filter(isCharged(selection));
  const monthly = monthlyItemIds
    .map((id) => monthlyItems[id])
    .filter(isCharged(selection));

  return {
    oneTimeCents: sumCents([
      startingPointPriceCents[start],
      extraPages * extraPagePriceCents,
      ...oneTime.map(({ priceCents }) => priceCents),
      ...monthly.map(({ setupCents = 0 }) => setupCents),
    ]),
    monthlyCents: sumCents(monthly.map(({ priceCents }) => priceCents)),
    oneTimeLines: [
      {
        name: startingPointNames[start],
        amount: formatUsd(startingPointPriceCents[start]),
        cents: startingPointPriceCents[start],
      },
      ...extraPageLines(extraPages),
      ...oneTime.map((item) => ({
        name: item.name,
        amount: oneTimePrice(item),
        cents: item.priceCents,
        ...(item.isFrom && { isFrom: true }),
        removes: removablePart(item),
      })),
      ...setupLines(monthly),
    ],
    monthlyLines: monthly.map((item) => ({
      name: item.name,
      amount: monthlyPrice(item.priceCents),
      cents: item.priceCents,
      removes: removablePart(item),
    })),
  };
};

export const describeMonthlyTotal = (cents: number) => {
  if (cents === 0) return "Nothing monthly";
  if (cents === monthlyItems.hosting.priceCents) {
    return `plus ${formatUsd(cents)} a month for hosting`;
  }
  return `plus ${formatUsd(cents)} a month`;
};

const statesDelivered: readonly PriceItemState[] = [
  "included",
  "added",
  "with-every-site",
  "in-care-pro",
];

/** Everything the price covers, whether or not it has a line of its own. */
export const itemsInPrice = (selection: PriceSelection): readonly PriceItem[] =>
  allItems.filter((item) =>
    statesDelivered.includes(priceItemState(selection, item)),
  );

/** The project request services that match what is in the price. */
export const servicesInPrice = (selection: PriceSelection): ServiceId[] => {
  const services = allItems
    .filter((item) => {
      const state = priceItemState(selection, item);
      return state === "included" || state === "added";
    })
    .flatMap(({ service }) => (service ? [service] : []));
  return [...new Set(services)];
};

/** The price as text, kept with a contact request as the visitor saw it. */
export const describeEstimate = (selection: PriceSelection) => {
  const { oneTimeCents, monthlyCents, oneTimeLines, monthlyLines } =
    estimatePrice(selection);

  return [
    ...[...oneTimeLines, ...monthlyLines].map(
      ({ name, amount }) => `${name}: ${amount}`,
    ),
    `Total: ${describeTotal(oneTimeCents, monthlyCents)}`,
  ].join("\n");
};

const describeTotal = (oneTimeCents: number, monthlyCents: number) =>
  monthlyCents === 0
    ? `${formatUsd(oneTimeCents)} one time`
    : `${formatUsd(oneTimeCents)} one time, ${describeMonthlyTotal(monthlyCents)}`;

export const describeEstimateTotal = (selection: PriceSelection) => {
  const { oneTimeCents, monthlyCents } = estimatePrice(selection);
  return describeTotal(oneTimeCents, monthlyCents);
};
