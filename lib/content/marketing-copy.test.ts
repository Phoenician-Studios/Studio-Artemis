import { describe, expect, it } from "vitest";
import {
  aiAssistantsPage,
  servicesPage,
  workPage,
} from "@/lib/content/marketing-pages";
import { questions } from "@/lib/content/questions";
import { quoteContents, quoteOptions } from "@/lib/content/quote";

describe("marketing copy", () => {
  it("quotes no prices", () => {
    const copy = JSON.stringify([
      servicesPage,
      workPage,
      aiAssistantsPage,
      questions,
      quoteOptions,
      quoteContents,
    ]);

    expect(copy).not.toMatch(/\$/);
  });
});
