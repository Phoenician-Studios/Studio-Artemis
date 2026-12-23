import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PricePlanner } from "@/components/pricing/price-planner";

const setup = () => {
  render(<PricePlanner cardClassName="bg-card" />);
  const summary = within(
    screen.getByRole("complementary", { name: "Your price" }),
  );
  const press = (name: string) =>
    userEvent.click(screen.getByRole("button", { name }));
  return { summary, total: summary.getByRole("status"), press };
};

describe("PricePlanner", () => {
  it("starts on the package", () => {
    const { total } = setup();

    expect(total).toHaveTextContent("$1,299one timeplus $9 a month");
    expect(
      screen.getByRole("button", { name: "Selected: Complete package" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("updates the price as parts are added and removed", async () => {
    const { total, summary, press } = setup();

    await press("One page more");
    await press("Add Admin dashboard");
    await press("Add Care Pro");
    expect(total).toHaveTextContent("$1,697one timeplus $79 a month");

    await userEvent.click(
      summary.getByRole("button", { name: "Remove 1 extra page" }),
    );
    expect(total).toHaveTextContent("$1,598");
  });

  it("removes a part from its row", async () => {
    const { total, press } = setup();

    await press("Add Brand logo");
    const [rowButton] = screen.getAllByRole("button", {
      name: "Remove Brand logo",
    });
    if (rowButton) await userEvent.click(rowButton);

    expect(total).toHaveTextContent("$1,299");
    expect(
      screen.getByRole("button", { name: "Add Brand logo" }),
    ).toBeVisible();
  });

  it("offers no website extras until there is a website", async () => {
    const { total, press } = setup();

    await press("Start with Google Business");

    expect(total).toHaveTextContent("$599one timeNothing monthly");
    expect(screen.queryByRole("button", { name: "One page more" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Add Admin dashboard" }),
    ).toBeNull();

    await press("Add Marketing website");
    expect(
      screen.getByRole("button", { name: "Add Admin dashboard" }),
    ).toBeVisible();
  });

  it("switches to the package when that is the better deal", async () => {
    const { total, press } = setup();

    await press("Start with a website");
    await press("Add Google Business Profile");
    await press("Switch to the package");

    expect(total).toHaveTextContent("$1,299");
  });

  it("sends the services and price to the quote form", async () => {
    const { summary, press } = setup();

    await press("Start with a website");
    await press("Add Brand logo");

    expect(
      summary.getByRole("link", { name: "Get this price in writing" }),
    ).toHaveAttribute(
      "href",
      "/start-project?services=website,logo&price=website.3.logo",
    );
  });

  it("starts over", async () => {
    const { total, press } = setup();

    await press("Start with a website");
    await press("Add AI phone receptionist");
    await press("Start over");

    expect(total).toHaveTextContent("$1,299one timeplus $9 a month");
  });

  it("keeps the page count between 3 and 20", async () => {
    const { press } = setup();
    const pages = screen.getByRole("group", { name: "Website pages" });

    expect(
      within(pages).getByRole("button", { name: "One page fewer" }),
    ).toBeDisabled();
    for (let page = 3; page < 20; page += 1) await press("One page more");

    expect(within(pages).getByText("+$1,683")).toBeVisible();
    expect(
      within(pages).getByRole("button", { name: "One page more" }),
    ).toBeDisabled();
  });
});
