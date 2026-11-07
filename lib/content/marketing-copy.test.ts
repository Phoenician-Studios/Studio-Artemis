import { describe, expect, it } from "vitest";
import { helpTopics } from "@/lib/content/help-topics";
import {
  aiAssistantsPage,
  servicesPage,
  workPage,
} from "@/lib/content/marketing-pages";

describe("marketing copy", () => {
  it("quotes no prices", () => {
    const descriptions = [
      servicesPage,
      workPage,
      aiAssistantsPage,
      ...helpTopics,
    ].map(({ description }) => description);

    for (const text of descriptions) expect(text).not.toMatch(/\$/);
  });
});
