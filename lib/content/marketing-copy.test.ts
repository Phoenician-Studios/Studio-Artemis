import { describe, expect, it } from "vitest";
import {
  aiAssistantsPage,
  servicesPage,
  workPage,
} from "@/lib/content/marketing-pages";
import { questions } from "@/lib/content/questions";

describe("marketing copy", () => {
  it("quotes no prices", () => {
    const copy = JSON.stringify([
      servicesPage,
      workPage,
      aiAssistantsPage,
      questions,
    ]);

    expect(copy).not.toMatch(/\$/);
  });
});
