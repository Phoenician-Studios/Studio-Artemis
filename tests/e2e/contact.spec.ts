import { expect, test } from "@playwright/test";
import { expectNoBlockingA11yViolations } from "./support/accessibility";
import {
  completeEmailVerification,
  testPassword,
  uniqueSuffix,
} from "./support/accounts";
import { findProjectRequestsByEmail } from "./support/emulators";

test("a visitor sends their price, signs up, signs and gets their bill", async ({
  page,
}) => {
  const email = `grace-${uniqueSuffix()}@example.com`;
  await page.goto("/pricing");
  await page.getByRole("button", { name: "Start with a website" }).click();
  await page.getByRole("button", { name: "Add Brand logo" }).click();
  await page.getByRole("link", { name: "Get this price in writing" }).click();

  await expect(page.getByRole("region", { name: "Your price" })).toContainText(
    "$948 one time",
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

  await page.getByRole("link", { name: "Create your account" }).click();
  await expect(page).toHaveURL("/sign-up");
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await page.getByLabel("Password", { exact: true }).fill(testPassword);
  await page.getByRole("button", { name: "Create account" }).click();
  await completeEmailVerification(page, { email });

  await page.getByRole("link", { name: "Review and sign" }).click();
  const agreement = page.getByRole("region", {
    name: "Your agreement",
    exact: true,
  });
  await expect(agreement).toContainText("$948");
  await expectNoBlockingA11yViolations(page, test.info(), "agreement");
  await agreement
    .getByLabel("Type your full name to sign")
    .fill("Grace Hopper");
  await agreement.getByRole("checkbox").check();
  await agreement.getByRole("button", { name: "Sign agreement" }).click();

  await expect(agreement.getByRole("status")).toContainText(
    "Signed electronically by Grace Hopper",
  );
  await agreement.getByRole("link", { name: "Pay $948 to start" }).click();
  await expect(page).toHaveURL(/\/portal\/payments\/agreement-/);
});

test("the corner button sends a message from any page", async ({ page }) => {
  const email = `ada-${uniqueSuffix()}@example.com`;
  await page.goto("/work?utm_source=door-hanger&utm_medium=print");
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
  await panel.getByLabel("How did you hear about us? (optional)").click();
  await page.getByRole("option", { name: "A flyer or business card" }).click();
  await panel.getByRole("button", { name: "Send message" }).click();

  await expect(
    panel.getByRole("heading", { name: "Message sent." }),
  ).toBeVisible();
  await expect
    .poll(() => findProjectRequestsByEmail(email))
    .toEqual([
      expect.objectContaining({
        problem: "Do you serve Anniston?",
        referralSource: "print",
        campaign: { source: "door-hanger", medium: "print" },
      }),
    ]);
});

test("old project form links land on the contact page", async ({ page }) => {
  await page.goto("/start-project?price=website.3.logo");

  await expect(page).toHaveURL("/contact?price=website.3.logo");
});
