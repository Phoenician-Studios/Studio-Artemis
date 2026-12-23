import { describe, expect, it } from "vitest";
import {
  defaultQuotePicks,
  quoteButtonLabel,
  quoteOptions,
} from "@/lib/content/quote";

describe("quoteButtonLabel", () => {
  it.each([
    [0, "Get a free quote"],
    [1, "Get a quote for 1 service"],
    [6, "Get a quote for 6 services"],
    [quoteOptions.length, "Get a quote for all seven"],
  ])("names %i picks", (count, label) => {
    expect(quoteButtonLabel(count)).toBe(label);
  });
});

describe("defaultQuotePicks", () => {
  it("only ticks options the picker shows", () => {
    const optionIds = quoteOptions.map(({ id }) => id);

    for (const id of defaultQuotePicks) expect(optionIds).toContain(id);
  });
});
