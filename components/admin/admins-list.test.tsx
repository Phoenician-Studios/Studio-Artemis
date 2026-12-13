import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AdminsList } from "@/components/admin/admins-list";
import type { User } from "@/lib/types/models";

const owner: User = {
  id: "owner-uid",
  email: "owner@example.com",
  displayName: "Studio Owner",
  role: "admin",
  stripeCustomerId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

const grace: User = {
  ...owner,
  id: "grace-uid",
  email: "grace@example.com",
  displayName: null,
};

describe("AdminsList", () => {
  it("names each admin and marks the one signed in", () => {
    render(<AdminsList admins={[owner, grace]} currentUid="owner-uid" />);

    const items = within(
      screen.getByRole("list", { name: "Admins" }),
    ).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Studio Owner");
    expect(items[0]).toHaveTextContent("owner@example.com");
    expect(items[0]).toHaveTextContent("You");
    // Without a display name, the email stands in.
    expect(items[1]).toHaveTextContent("grace@example.com");
    expect(items[1]).not.toHaveTextContent("You");
  });
});
