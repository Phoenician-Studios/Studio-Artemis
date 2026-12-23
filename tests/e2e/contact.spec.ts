import { expect, test } from "@playwright/test";
import { uniqueSuffix } from "./support/accounts";
import { findProjectRequestsByEmail } from "./support/emulators";

test("a visitor sends their calculator price with a message", async ({
  page,
}) => {
  const email = `grace-${uniqueSuffix()}@example.com`;
  await page.goto("/pricing");
  await page.getByRole("button", { name: "Start with a website" }).click();
  await page.getByRole("button", { name: "Add Brand logo" }).click();
  await page.getByRole("link", { name: "Get this price in writing" }).click();

  await expect(page.getByRole("region", { name: "Your price" })).toContainText(
    "$748 one time",
  );
  await page.getByLabel("Name", { exact: true }).fill("Grace Hopper");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Phone (optional)").fill("256-555-0100");
  await page
    .getByLabel("How can we help?")
    .fill("Our booking calls go to voicemail after hours.");
  await page.getByRole("button", { name: "Send message" }).click();

  await expect(
    page.getByRole("heading", { name: "Message sent." }),
  ).toBeFocused();
  await expect
    .poll(() => findProjectRequestsByEmail(email))
    .toEqual([
      expect.objectContaining({
        uid: null,
        name: "Grace Hopper",
        phone: "256-555-0100",
        services: ["website", "logo"],
        estimate: expect.stringContaining("Brand logo: $149"),
        status: "new",
      }),
    ]);
});

test("the corner button sends a message from any page", async ({ page }) => {
  const email = `ada-${uniqueSuffix()}@example.com`;
  await page.goto("/work");
  await page.getByRole("button", { name: "Contact us" }).click();

  const panel = page.getByRole("dialog", { name: "Get in touch" });
  await expect(panel.getByRole("link", { name: "Call us" })).toHaveAttribute(
    "href",
    /^tel:/,
  );
  await expect(panel.getByRole("link", { name: "Email us" })).toHaveAttribute(
    "href",
    /^mailto:/,
  );
  await panel.getByLabel("Name", { exact: true }).fill("Ada Lovelace");
  await panel.getByLabel("Email", { exact: true }).fill(email);
  await panel.getByLabel("How can we help?").fill("Do you serve Anniston?");
  await panel.getByRole("button", { name: "Send message" }).click();

  await expect(
    panel.getByRole("heading", { name: "Message sent." }),
  ).toBeVisible();
  await expect
    .poll(() => findProjectRequestsByEmail(email))
    .toEqual([expect.objectContaining({ problem: "Do you serve Anniston?" })]);
});

test("old project form links land on the contact page", async ({ page }) => {
  await page.goto("/start-project?price=website.3.logo");

  await expect(page).toHaveURL("/contact?price=website.3.logo");
});
