import { expect, test, type Page } from "@playwright/test";
import {
  newAccount,
  signIn,
  signUp,
  uniqueSuffix,
  type Account,
} from "./support/accounts";
import { createAdminAccount, seedDemoAccessRequest } from "./support/emulators";

// The request form is rate limited per IP, so each test sends from its own.
test.beforeEach(async ({ page }) => {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}`,
  });
});

const requestCard = (page: Page, name: string) =>
  page.getByRole("article", { name });

const signInAsNewAdmin = async (page: Page) => {
  const admin: Account = newAccount("Studio Owner");
  await createAdminAccount(admin);
  await signIn(page, admin, "/admin/demo-access");
  await expect(page).toHaveURL("/admin/demo-access");
};

test.describe("an admin with a demo request", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("sends a visitor a private link that opens their demos", async ({
    page,
  }) => {
    const suffix = uniqueSuffix();
    const name = `Grace ${suffix}`;
    const email = `grace-${suffix}@example.com`;

    await page.goto("/ai-assistants");
    const form = page.locator("section#demo form");
    await form.getByLabel("Name").fill(name);
    await form.getByLabel("Email").fill(email);
    await form.getByRole("checkbox", { name: "Chat demo" }).check();
    await form.getByRole("button", { name: "Request access" }).click();
    await expect(page.getByText(/review your request/)).toBeVisible();

    await signInAsNewAdmin(page);
    const card = requestCard(page, name);
    await expect(card).toContainText("Pending");
    await card.getByRole("button", { name: "Create link" }).click();
    await page.getByRole("button", { name: "Generate link" }).click();

    const link = page.getByLabel("Demo link");
    await expect(link).toHaveValue(/\/demo\/[A-Za-z0-9_-]{43}$/);
    const url = new URL(await link.inputValue());
    await expect(
      page.getByRole("link", { name: `Email it to ${name}` }),
    ).toHaveAttribute(
      "href",
      new RegExp(`^mailto:${encodeURIComponent(email)}`),
    );
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(card).toContainText("Granted");
    await expect(card).toContainText("Private link");

    await page.goto(url.pathname);
    await expect(
      page.getByRole("heading", { level: 1, name: "Your demos" }),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "Chat demo" })).toContainText(
      "Unlocked",
    );

    await page.goto("/admin/demo-access");
    await requestCard(page, name)
      .getByRole("button", { name: "Revoke" })
      .click();
    await page.getByRole("button", { name: "Revoke access" }).click();
    await expect(requestCard(page, name)).toContainText("Revoked");

    await page.goto(url.pathname);
    await expect(
      page.getByRole("heading", { name: "This demo link isn't available" }),
    ).toBeVisible();
  });
});

test("an admin unlocks the demo on the requester's account", async ({
  page,
  browser,
}) => {
  const client = newAccount("Ada Lovelace");
  await signUp(page, client);
  await expect(page).toHaveURL("/portal");
  await page.goto("/portal/demos");
  await expect(page.getByText("No demos unlocked yet")).toBeVisible();

  const requesterName = `Ada ${uniqueSuffix()}`;
  await seedDemoAccessRequest({
    name: requesterName,
    email: client.email,
    channels: ["phone", "chat"],
  });

  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await signInAsNewAdmin(adminPage);
  await requestCard(adminPage, requesterName)
    .getByRole("button", { name: "Unlock on account" })
    .click();
  await adminPage.getByRole("button", { name: "Unlock demo" }).click();
  await expect(adminPage.getByRole("dialog")).toContainText(
    `Unlocked on ${client.email}'s account`,
  );
  await adminContext.close();

  await page.reload();
  await expect(page.getByRole("region", { name: "Chat demo" })).toContainText(
    "Unlocked",
  );
  await expect(page.getByRole("region", { name: "Phone demo" })).toContainText(
    "Unlocked",
  );
});

test("an admin is told when no account uses the request's email", async ({
  page,
}) => {
  const suffix = uniqueSuffix();
  const name = `Guest ${suffix}`;
  const email = `guest-${suffix}@example.com`;
  await seedDemoAccessRequest({ name, email });

  await signInAsNewAdmin(page);
  await requestCard(page, name)
    .getByRole("button", { name: "Unlock on account" })
    .click();
  await page.getByRole("button", { name: "Unlock demo" }).click();

  await expect(page.getByRole("alert")).toContainText(
    `No account uses ${email} yet.`,
  );

  await page.keyboard.press("Escape");
  await requestCard(page, name)
    .getByRole("button", { name: "Decline" })
    .click();
  await page.getByRole("button", { name: "Decline request" }).click();
  await expect(requestCard(page, name)).toContainText("Declined");
});
