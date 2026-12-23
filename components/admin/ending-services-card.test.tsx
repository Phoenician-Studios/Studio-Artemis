import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EndingServicesCard } from "@/components/admin/ending-services-card";
import { aSubscription } from "@/tests/support/portal-fixtures";

const endsOn = new Date("2026-12-01T00:00:00.000Z");

describe("EndingServicesCard", () => {
  it("tells the studio whose service ends, when, and what to do", () => {
    render(
      <EndingServicesCard
        services={[
          {
            endsOn,
            plan: aSubscription({
              plan: "ads_management",
              cancelAt: endsOn,
              adsAfterEnd: "pause",
            }),
            client: {
              id: "ada",
              email: "ada@example.com",
              displayName: "Ada Lovelace",
              role: "client",
              stripeCustomerId: null,
              createdAt: endsOn,
            },
          },
        ]}
      />,
    );

    const item = screen.getByRole("listitem");
    expect(item).toHaveTextContent("Google Ads management, Ada Lovelace");
    expect(item).toHaveTextContent("Pause their Google Ads.");
    expect(item).toHaveTextContent("Ends Dec 1, 2026");
    expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute(
      "href",
      "/admin/clients/ada",
    );
  });
});
