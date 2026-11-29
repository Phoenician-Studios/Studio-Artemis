import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClientsTable } from "@/components/admin/clients-table";
import type { User } from "@/lib/types/models";

const aClient = (overrides: Partial<User> = {}): User => ({
  id: "ada-uid",
  email: "ada@example.com",
  displayName: "Ada Lovelace",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-11-01T12:00:00.000Z"),
  ...overrides,
});

describe("ClientsTable", () => {
  it("links each client to their page with their role", () => {
    render(
      <ClientsTable
        clients={[
          aClient(),
          aClient({
            id: "owner-uid",
            email: "owner@example.com",
            displayName: null,
            role: "admin",
          }),
        ]}
      />,
    );

    const [, adaRow, ownerRow] = screen.getAllByRole("row");
    expect(
      within(adaRow).getByRole("link", { name: "Ada Lovelace" }),
    ).toHaveAttribute("href", "/admin/clients/ada-uid");
    expect(within(adaRow).getByText("Client")).toBeInTheDocument();
    expect(
      within(ownerRow).getByRole("link", { name: "owner@example.com" }),
    ).toBeInTheDocument();
    expect(within(ownerRow).getByText("Admin")).toBeInTheDocument();
  });
});
