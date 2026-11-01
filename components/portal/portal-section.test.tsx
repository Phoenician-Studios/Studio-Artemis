import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortalSection } from "@/components/portal/portal-section";

describe("PortalSection", () => {
  it("labels its content with a heading and links to the full view", () => {
    render(
      <PortalSection
        title="Recent requests"
        link={{ label: "All requests", href: "/portal/requests" }}
      >
        <p>Content</p>
      </PortalSection>,
    );

    expect(
      screen.getByRole("region", { name: "Recent requests" }),
    ).toHaveTextContent("Content");
    expect(screen.getByRole("link", { name: "All requests" })).toHaveAttribute(
      "href",
      "/portal/requests",
    );
  });
});
