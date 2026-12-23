import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServiceDetailSection } from "@/components/marketing/service-detail-section";
import { services, servicesById } from "@/lib/content/services";

describe("ServiceDetailSection", () => {
  it.each(services)("explains $title in full", (service) => {
    render(
      <ServiceDetailSection service={service} tone="card" example={null} />,
    );
    const region = screen.getByRole("region", { name: service.title });

    expect(region).toHaveAttribute("id", service.id);
    expect(within(region).getByText(service.introduction)).toBeInTheDocument();
    expect(within(region).getByText(service.whyItMatters)).toBeInTheDocument();
    for (const { title, description } of service.steps) {
      expect(
        within(region).getByRole("heading", { level: 4, name: title }),
      ).toBeInTheDocument();
      expect(within(region).getByText(description)).toBeInTheDocument();
    }
    for (const item of [...service.needs, ...service.results]) {
      expect(within(region).getByText(item)).toBeInTheDocument();
    }
  });

  it("warns that the domain name costs extra", () => {
    render(
      <ServiceDetailSection
        service={servicesById.website}
        tone="paper"
        example={null}
      />,
    );

    expect(screen.getByText(/Your domain name costs extra/)).toBeVisible();
  });
});
