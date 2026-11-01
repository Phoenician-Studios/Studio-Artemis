import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortalPageSkeleton } from "@/components/portal/portal-page-skeleton";

describe("PortalPageSkeleton", () => {
  it("announces that the page is loading", () => {
    render(<PortalPageSkeleton />);

    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  });
});
