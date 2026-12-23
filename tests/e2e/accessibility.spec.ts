import { expect, test } from "@playwright/test";
import { expectNoBlockingA11yViolationsInBothThemes } from "./support/accessibility";
import {
  newAccount,
  signIn,
  submitSignUpForm,
  testPassword,
  uniqueSuffix,
} from "./support/accounts";
import { randomBytes } from "node:crypto";
import { workItemFixturePath } from "../fixtures/work-items/client-sheet-xlsx";
import {
  createAdminAccount,
  seedBilledClient,
  seedClient,
  seedDemoAccessRequest,
  seedDemoLinkGrant,
  seedGuestProjectRequest,
  seedPaymentRequest,
  seedReceptionistCall,
  seedSubscriptionRequest,
  seedWorkItem,
} from "./support/emulators";

const publicPages = [
  {
    path: "/",
    heading: "Everything your business needs online, set up for you.",
  },
  {
    path: "/services",
    heading: "Six things we set up, explained in full",
  },
  { path: "/pricing", heading: "See your price before you call" },
  { path: "/work", heading: "Products we designed, built and launched" },
  {
    path: "/ai-assistants",
    heading: "An assistant that answers when you can't",
  },
  { path: "/start-project", heading: "What would help your business?" },
  { path: "/privacy", heading: "Privacy Policy" },
  { path: "/terms", heading: "Terms of Service" },
  { path: "/blog", heading: "Answers for small business owners" },
  {
    path: "/blog/landing-page-or-full-website",
    heading: "Landing page or full website: which one do you need?",
  },
  { path: "/sign-in", heading: "Welcome back" },
  { path: "/sign-up", heading: "Create your account" },
  { path: "/reset-password", heading: "Reset your password" },
];

for (const { path, heading } of publicPages) {
  test(`${path} has no serious accessibility violations in either theme`, async ({
    page,
  }, testInfo) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();

    await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  });
}

test("the wizard's later steps have no serious accessibility violations", async ({
  page,
}, testInfo) => {
  await page.goto("/start-project");
  await page.getByRole("button", { name: /Web application/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Budget and timing" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.getByRole("radio", { name: "$10k–25k" }).click();
  await page.getByRole("radio", { name: "1–3 months" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Tell us about you" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.getByRole("link", { name: "Back to site" }).click();
  await expect(
    page.getByRole("alertdialog", { name: "Leave before sending?" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the email verification page has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  await page.goto("/sign-up");
  await submitSignUpForm(page, newAccount());
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();

  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("a shown password has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  await page.goto("/sign-in");
  await page.getByLabel("Password", { exact: true }).fill("not-a-real-one");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the client portal has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  // Ten pages, each checked in both themes.
  test.slow();
  const client = await seedBilledClient("Ada");
  const paymentRequestId = await seedPaymentRequest({ uid: client.uid });
  // Pending plans show as banners on the overview and billing pages.
  await seedSubscriptionRequest({ uid: client.uid });
  await seedWorkItem({ uid: client.uid, change: "Swap the hero photo." });
  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL("/portal");

  for (const path of [
    "/portal",
    "/portal/requests",
    `/portal/requests/${client.requestId}`,
    "/portal/requests?tab=changes",
    "/portal/services",
    "/portal/billing",
    "/portal/payments",
    `/portal/payments/${paymentRequestId}`,
    `/portal/payments/${client.paymentId}`,
    "/portal/demos",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  }

  await page.goto("/portal/requests?tab=changes");
  await page.getByRole("button", { name: "Report a bug" }).click();
  await expect(
    page.getByRole("dialog", { name: "Report a bug" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.goto("/portal/services");
  await page.getByRole("button", { name: /^Cancel service/ }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the work item import dialog has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const client = await seedClient("Ada");
  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL("/portal");
  await page.goto("/portal/requests?tab=changes");

  await page.getByRole("button", { name: "About importing a sheet" }).click();
  await expect(page.getByRole("tooltip")).toContainText("Bulk upload");
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Import a sheet" }).click();
  const dialog = page.getByRole("dialog", { name: "Import a sheet" });
  await expect(dialog.getByLabel("Spreadsheet")).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await dialog
    .getByLabel("Spreadsheet")
    .setInputFiles(workItemFixturePath("bad-rows.csv"));
  await dialog.getByRole("button", { name: "Preview" }).click();
  await expect(
    dialog.getByRole("list", { name: "Rows left out" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the admin view has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const requestId = `a11y-request-${uniqueSuffix()}`;
  await seedGuestProjectRequest({
    id: requestId,
    name: "Grace Hopper",
    email: `grace-${uniqueSuffix()}@example.com`,
  });
  await signIn(page, admin, "/admin");
  await expect(page).toHaveURL("/admin");

  await expect(
    page.getByRole("heading", { level: 1, name: "Requests" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.goto(`/admin/requests/${requestId}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Web application" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.getByRole("button", { name: "Request payment" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Use SOW phases" }).click();
  await expect(page.getByRole("group", { name: "Line 4" })).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the admin client pages have no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const client = await seedBilledClient("Linus");
  await seedSubscriptionRequest({ uid: client.uid });
  await seedWorkItem({ uid: client.uid, change: "Swap the hero photo." });
  await seedWorkItem({
    uid: client.uid,
    order: 2,
    where: "Footer",
    change: "Fix the footer.",
  });
  await signIn(page, admin, "/admin/clients");

  await expect(
    page.getByRole("heading", { level: 1, name: "Clients" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.goto(`/admin/clients/${client.uid}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Linus" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.getByRole("button", { name: "Request payment" }).click();
  await expect(
    page.getByRole("dialog", { name: "Request a payment" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  await page.keyboard.press("Escape");

  await page.getByRole("checkbox", { name: "Select all (2)" }).check();
  await page.getByRole("button", { name: "Bill selected (2)" }).click();
  await expect(
    page.getByRole("radiogroup").filter({ visible: true }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Set up monthly plan" }).click();
  await expect(
    page.getByRole("dialog", { name: "Set up a monthly plan" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Add item" }).click();
  await expect(
    page.getByRole("dialog", { name: "Add a work item" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  await page.keyboard.press("Escape");

  await page
    .getByRole("button", { name: "Edit Home + Services" })
    .filter({ visible: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Edit work item" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the admin changes tab has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const client = await seedBilledClient("Ada");
  await seedWorkItem({ uid: client.uid, change: "Swap the hero photo." });
  await signIn(page, admin, `/admin?tab=changes&client=${client.uid}`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Requests" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Ada" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page
    .getByRole("button", { name: "Delete Home + Services" })
    .filter({ visible: true })
    .click();
  await expect(
    page.getByRole("alertdialog", { name: "Delete this work item?" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the admin call pages have no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const callId = randomBytes(32).toString("base64url");
  const callerName = `Grace ${uniqueSuffix()}`;
  await seedReceptionistCall({ id: callId, callerName });
  await signIn(page, admin, "/admin/calls");
  await expect(page).toHaveURL("/admin/calls");

  await expect(
    page.getByRole("heading", { level: 1, name: "Receptionist calls" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.goto(`/admin/calls/${callId}`);
  await expect(
    page.getByRole("heading", { level: 1, name: callerName }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the admin settings page has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  await signIn(page, admin, "/admin/settings");

  await expect(page.getByRole("list", { name: "Admins" })).toContainText(
    admin.name,
  );
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("the demo access admin page has no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const name = `Grace ${uniqueSuffix()}`;
  await seedDemoAccessRequest({
    name,
    email: `grace-${uniqueSuffix()}@example.com`,
  });
  await signIn(page, admin, "/admin/demo-access");
  await expect(page).toHaveURL("/admin/demo-access");

  await expect(page.getByRole("article", { name })).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page
    .getByRole("article", { name })
    .getByRole("button", { name: "Create link" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page
    .getByRole("article", { name })
    .getByRole("button", { name: "Decline" })
    .click();
  await expect(
    page.getByRole("alertdialog", { name: "Decline this request?" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});

test("private demo links have no serious accessibility violations", async ({
  page,
}, testInfo) => {
  const token = randomBytes(32).toString("base64url");
  await seedDemoLinkGrant(token);

  await page.goto(`/demo/${token}`);
  await expect(page.getByRole("region", { name: "Chat demo" })).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);

  await page.goto(`/demo/${randomBytes(32).toString("base64url")}`);
  await expect(
    page.getByRole("heading", { name: "This demo link isn't available" }),
  ).toBeVisible();
  await expectNoBlockingA11yViolationsInBothThemes(page, testInfo);
});
