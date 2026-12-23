import { describe, expect, it } from "vitest";
import {
  businessServiceIds,
  otherServices,
  services,
} from "@/lib/content/services";
import { serviceIds } from "@/lib/validation/project-request";

describe("services", () => {
  it("lists the six in the order the site presents them", () => {
    expect(services.map(({ id }) => id)).toEqual(businessServiceIds);
  });

  it("leads with the website", () => {
    expect(services[0]?.id).toBe("website");
  });

  it("can all be asked for in the quote form", () => {
    for (const { id } of services) expect(serviceIds).toContain(id);
  });

  it("quotes no prices while pricing is unpublished", () => {
    expect(JSON.stringify([services, otherServices])).not.toMatch(/\$\d/);
  });
});
