import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { expectNoBlockingA11yViolations } from "./support/accessibility";
import { newAccount, signIn, signUp, uniqueSuffix } from "./support/accounts";
import {
  createAdminAccount,
  findDemoGrantMinutesUsed,
  revokeDemoGrant,
  seedDemoAccessRequest,
  seedDemoAccountGrant,
  seedDemoLinkGrant,
} from "./support/emulators";

// The receptionist is the stand-in model from playwright.config.ts: "book ...
// for <name>" books a discovery call, anything else gets a stock answer.
// The chat routes are rate limited per IP, so each test sends from its own.
test.beforeEach(async ({ page }) => {
  const octet = () => Math.floor(Math.random() * 254) + 1;
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}`,
  });
});

const chatCard = (page: Page) =>
  page.getByRole("region", { name: "Chat demo" });

const transcriptOf = (page: Page) =>
  page.getByRole("log", { name: "Chat transcript" });

const sendMessage = async (page: Page, message: string) => {
  await chatCard(page).getByLabel("Your message").fill(message);
  await chatCard(page).getByRole("button", { name: "Send" }).click();
};

const startChat = async (page: Page) => {
  await chatCard(page).getByRole("button", { name: "Start a chat" }).click();
  await expect(transcriptOf(page)).toContainText(
    "thanks for calling Studio Artemis",
  );
};

const newDemoToken = () => randomBytes(32).toString("base64url");

test("a link holder chats with the receptionist and sees a summary", async ({
  page,
  browser,
}) => {
  const name = `Grace ${uniqueSuffix()}`;
  await seedDemoAccessRequest({
    name,
    email: `grace-${uniqueSuffix()}@example.com`,
  });

  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  await signIn(page, admin, "/admin/demo-access");
  await expect(page).toHaveURL("/admin/demo-access");
  await page
    .getByRole("article", { name })
    .getByRole("button", { name: "Create link" })
    .click();
  await page.getByRole("button", { name: "Generate link" }).click();
  const link = page.getByLabel("Demo link");
  await expect(link).toHaveValue(/\/demo\/[A-Za-z0-9_-]{43}$/);
  const { pathname } = new URL(await link.inputValue());

  // The link holder has no account and no session.
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(pathname);
  await expect(visitor.getByText(/30 of 30 minutes left/)).toBeVisible();
  await startChat(visitor);
  await sendMessage(visitor, "What do you build?");
  await expect(transcriptOf(visitor)).toContainText(
    "We build websites, web apps and AI assistants.",
  );
  await sendMessage(visitor, `Book a discovery call for ${name}`);
  await expect(transcriptOf(visitor)).toContainText(
    "The team will confirm the time with you.",
  );

  await chatCard(visitor).getByRole("button", { name: "End chat" }).click();
  const summary = visitor.getByRole("region", { name: "Chat summary" });
  await expect(summary).toContainText(
    "The caller asked about Studio Artemis and talked to the receptionist.",
  );
  await expect(summary).toContainText("Discovery call requested");
  // The chat's time was charged, so the hub refreshed below the full budget.
  await expect(visitor.getByText(/29 of 30 minutes left/)).toBeVisible();
  await visitorContext.close();

  await page.goto("/admin/calls");
  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toBeVisible();
  await row.getByRole("link", { name }).click();
  await expect(page.getByText(/^Chat, /)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Demo access" }),
  ).toBeVisible();
  await expect(page.getByText("Private link")).toBeVisible();
});

test("a user with the demo unlocked on their account chats from the portal", async ({
  page,
}, testInfo) => {
  const client = newAccount("Ada Lovelace");
  await signUp(page, client);
  await expect(page).toHaveURL("/portal");
  const grantId = await seedDemoAccountGrant(client.email);

  await page.goto("/portal/demos");
  await startChat(page);
  await sendMessage(page, "What do you build?");
  await expect(transcriptOf(page)).toContainText(
    "We build websites, web apps and AI assistants.",
  );
  await expectNoBlockingA11yViolations(page, testInfo);

  await chatCard(page).getByRole("button", { name: "End chat" }).click();
  await expect(
    page.getByRole("region", { name: "Chat summary" }),
  ).toContainText("The caller asked about Studio Artemis");
  await expect(chatCard(page).getByRole("status")).toHaveText("Chat ended");
  await expectNoBlockingA11yViolations(page, testInfo);
  expect(await findDemoGrantMinutesUsed(grantId)).toBeGreaterThan(0);
});

test("a revoked link is refused, even mid-chat", async ({ page }) => {
  const token = newDemoToken();
  const grantId = await seedDemoLinkGrant(token);

  await page.goto(`/demo/${token}`);
  await startChat(page);
  await revokeDemoGrant(grantId);
  await sendMessage(page, "Are you still there?");

  await expect(chatCard(page)).toContainText(
    "This chat demo isn't available. It may have expired or been switched off.",
  );
  await expect(transcriptOf(page)).not.toContainText("We build websites");

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "This demo link isn't available" }),
  ).toBeVisible();
});

test("a demo with no minutes left can't start a chat", async ({ page }) => {
  const token = newDemoToken();
  await seedDemoLinkGrant(token, { minutesBudget: 10, minutesUsed: 10 });

  await page.goto(`/demo/${token}`);

  await expect(chatCard(page)).toContainText("used all the minutes");
  await expect(
    chatCard(page).getByRole("button", { name: "Start a chat" }),
  ).toHaveCount(0);
});
