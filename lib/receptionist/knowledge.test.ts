import { describe, expect, it } from "vitest";
import { aiAssistant } from "@/lib/content/ai-assistant";
import { planOffers } from "@/lib/content/plan-offers";
import { otherServices, services } from "@/lib/content/services";
import {
  buildReceptionistSystemPrompt,
  buildSummaryPrompt,
  receptionistGreeting,
} from "@/lib/receptionist/knowledge";
import { receptionistTools } from "@/lib/receptionist/tools";
import { siteConfig } from "@/lib/site-config";

describe("buildReceptionistSystemPrompt", () => {
  const prompt = buildReceptionistSystemPrompt({});

  it("plays Studio Artemis with its real contact details", () => {
    expect(prompt).toContain(siteConfig.name);
    expect(prompt).toContain(siteConfig.email);
    expect(prompt).toContain(siteConfig.phone.display);
    expect(prompt).toContain(siteConfig.location);
  });

  it("knows every service the site offers", () => {
    for (const service of [...services, ...otherServices]) {
      expect(prompt).toContain(service.title);
      expect(prompt).toContain(service.description);
    }
  });

  it("knows what the AI assistants do", () => {
    for (const capability of aiAssistant.capabilities) {
      expect(prompt).toContain(capability);
    }
  });

  it("quotes only the plan prices from the plan offers", () => {
    for (const offer of planOffers) {
      expect(prompt).toContain(`${offer.name}: ${offer.price}`);
    }
    const prices = prompt.match(/\$[\d,]+/g) ?? [];
    // A description may price what runs over, like extra call minutes.
    const offeredPrices = planOffers.flatMap(
      ({ price, description }) =>
        `${price} ${description}`.match(/\$[\d,]+/g) ?? [],
    );
    expect(prices.every((price) => offeredPrices.includes(price))).toBe(true);
  });

  it("leaves the booking link out until one is configured", () => {
    expect(prompt).not.toMatch(/https?:\/\//);

    const withLink = buildReceptionistSystemPrompt({
      bookingUrl: "https://cal.example/studio",
    });
    expect(withLink).toContain("https://cal.example/studio");
  });

  it("names every tool the receptionist can use", () => {
    for (const tool of receptionistTools) {
      expect(prompt).toContain(tool.name);
    }
  });

  it("is identical on every call, so the prompt cache can reuse it", () => {
    expect(buildReceptionistSystemPrompt({})).toBe(prompt);
  });
});

describe("receptionistGreeting", () => {
  it("introduces Studio Artemis", () => {
    expect(receptionistGreeting).toContain(siteConfig.name);
  });
});

describe("buildSummaryPrompt", () => {
  it("names the studio it summarizes calls for", () => {
    expect(buildSummaryPrompt()).toContain(siteConfig.name);
  });
});
