import { describe, expect, it } from "vitest";
import {
  monthlyItems,
  oneTimeItems,
  packagePartsCents,
  packageSavingsCents,
} from "@/lib/content/price-list";
import {
  describeEstimate,
  describeMonthlyTotal,
  estimatePrice,
  priceItemState,
  servicesInPrice,
} from "@/lib/pricing/estimate";
import {
  defaultPriceSelection,
  type PriceSelection,
} from "@/lib/pricing/price-selection";

const select = (changes: Partial<PriceSelection> = {}): PriceSelection => ({
  ...defaultPriceSelection,
  ...changes,
});

const totals = (selection: PriceSelection) => {
  const { oneTimeCents, monthlyCents } = estimatePrice(selection);
  return [oneTimeCents / 100, monthlyCents / 100];
};

describe("the package", () => {
  it("saves $347 on its four parts", () => {
    expect(packagePartsCents).toBe(164_600);
    expect(packageSavingsCents).toBe(34_700);
  });
});

describe("estimatePrice", () => {
  it.each([
    ["the package", select(), [1299, 9]],
    ["Google Business", select({ start: "google-business" }), [599, 0]],
    ["a website", select({ start: "website" }), [599, 9]],
    [
      "Google Business and a website",
      select({ start: "google-business", addOns: ["website"] }),
      [1198, 9],
    ],
    [
      "extra pages and one-time add-ons",
      select({ pages: 5, addOns: ["admin-dashboard", "logo"] }),
      [1945, 9],
    ],
    [
      "the receptionist's setup and monthly price",
      select({ addOns: ["ai-assistant"] }),
      [1598, 108],
    ],
    [
      "Care Pro in place of the hosting fee",
      select({ addOns: ["care-pro"] }),
      [1299, 79],
    ],
  ])("adds up %s", (_, selection, expected) => {
    expect(totals(selection)).toEqual(expected);
  });

  it("doesn't charge twice for a part the package already has", () => {
    expect(totals(select({ addOns: ["analytics", "website"] }))).toEqual([
      1299, 9,
    ]);
  });

  it("leaves out pages and add-ons that need a website when there is none", () => {
    const selection = select({
      start: "google-business",
      pages: 8,
      addOns: ["admin-dashboard", "online-payments", "care-pro"],
    });

    expect(totals(selection)).toEqual([599, 0]);
    expect(estimatePrice(selection).oneTimeLines).toHaveLength(1);
  });

  it("lists what can be taken out, but never the start or hosting", () => {
    const { oneTimeLines, monthlyLines } = estimatePrice(
      select({ pages: 4, addOns: ["online-payments", "ai-assistant"] }),
    );

    expect(oneTimeLines).toEqual([
      { name: "Complete package", amount: "$1,299", cents: 129_900 },
      {
        name: "1 extra page",
        amount: "$99",
        cents: 9_900,
        removes: "extra-pages",
      },
      {
        name: "Online payments",
        amount: "from $299",
        cents: 29_900,
        isFrom: true,
        removes: "online-payments",
      },
      {
        name: "AI phone receptionist setup",
        amount: "$299",
        cents: 29_900,
        removes: "ai-assistant",
      },
    ]);
    expect(monthlyLines).toEqual([
      { name: "Website hosting", amount: "$9/mo", cents: 900 },
      {
        name: "AI phone receptionist",
        amount: "$99/mo",
        cents: 9_900,
        removes: "ai-assistant",
      },
    ]);
  });
});

describe("priceItemState", () => {
  it.each([
    ["included", select(), oneTimeItems.website],
    ["available", select(), oneTimeItems.logo],
    ["added", select({ addOns: ["logo"] }), oneTimeItems.logo],
    [
      "needs-website",
      select({ start: "google-business" }),
      oneTimeItems["admin-dashboard"],
    ],
    ["with-every-site", select(), monthlyItems.hosting],
    ["in-care-pro", select({ addOns: ["care-pro"] }), monthlyItems.hosting],
    [
      "needs-website",
      select({ start: "google-business", addOns: ["care-pro"] }),
      monthlyItems.hosting,
    ],
  ] as const)("is %s", (state, selection, item) => {
    expect(priceItemState(selection, item)).toBe(state);
  });
});

describe("describeMonthlyTotal", () => {
  it.each([
    [0, "Nothing monthly"],
    [900, "plus $9 a month for hosting"],
    [17_800, "plus $178 a month"],
  ])("words %d cents", (cents, words) => {
    expect(describeMonthlyTotal(cents)).toBe(words);
  });
});

describe("servicesInPrice", () => {
  it("names each matching service once", () => {
    expect(
      servicesInPrice(
        select({ addOns: ["logo", "ads-management", "ai-assistant"] }),
      ),
    ).toEqual([
      "google-business",
      "website",
      "analytics",
      "google-ads",
      "logo",
      "ai-assistant",
    ]);
  });
});

describe("describeEstimate", () => {
  it("writes the price out line by line", () => {
    expect(describeEstimate(select({ pages: 5, addOns: ["logo"] }))).toBe(
      [
        "Complete package: $1,299",
        "2 extra pages: $198",
        "Brand logo: $149",
        "Website hosting: $9/mo",
        "Total: $1,646 one time, plus $9 a month for hosting",
      ].join("\n"),
    );
  });
});
