import { afterEach, describe, expect, it, vi } from "vitest";
import { readCampaign, rememberCampaign } from "@/lib/attribution/campaign";

const visit = (path: string) => window.history.replaceState(null, "", path);

describe("the campaign a visitor came from", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    visit("/");
  });

  it("is remembered on the pages after the tagged one", () => {
    visit("/website-design?utm_source=visit&utm_campaign=calhoun&price=x");
    rememberCampaign();
    visit("/contact");
    rememberCampaign();

    expect(readCampaign()).toEqual({ source: "visit", campaign: "calhoun" });
  });

  it("is nothing for an untagged visit", () => {
    visit("/contact?price=website.3");
    rememberCampaign();

    expect(readCampaign()).toBeUndefined();
  });

  it("is nothing when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    visit("/?utm_source=visit");

    expect(rememberCampaign).not.toThrow();
    expect(readCampaign()).toBeUndefined();
  });
});
