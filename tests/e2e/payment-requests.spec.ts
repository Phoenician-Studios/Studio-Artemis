import { expect, test } from "@playwright/test";
import {
  adminClientHref,
  portalPaymentHref,
  portalRequestsHref,
  routes,
} from "@/lib/routes";
import {
  newAccount,
  signIn,
  testPassword,
  uniqueSuffix,
} from "./support/accounts";
import { openSidebar } from "./support/app-shell";
import {
  createAdminAccount,
  seedBilledClient,
  seedClient,
  seedPaymentRequest,
  seedWorkItem,
} from "./support/emulators";
import { fakeClientSecret, stubStripeJs } from "./support/stripe-js";

// Runs against the emulators; Checkout Sessions come from the fake Stripe
// server started by playwright.config.ts.
const dueMessage =
  "Studio Artemis requested $2,000 for Homepage design and 1 more service.";

test("an admin requests an itemised payment from a client's page", async ({
  page,
}) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  // The admin's client pages list accounts with a profile.
  const client = await seedBilledClient("Linus");

  await signIn(page, admin, adminClientHref(client.uid));
  await expect(
    page.getByRole("heading", { level: 1, name: "Linus" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Request payment" }).click();

  const dialog = page.getByRole("dialog", { name: "Request a payment" });
  await dialog.getByLabel("Service 1", { exact: true }).fill("Homepage design");
  await dialog.getByLabel("Amount 1 (USD)").fill("1,200");
  await dialog.getByRole("button", { name: "Add service" }).click();
  await dialog
    .getByLabel("Service 2", { exact: true })
    .fill("Booking integration");
  await dialog.getByLabel("Amount 2 (USD)").fill("800");
  await expect(dialog.getByRole("status", { name: "Total" })).toHaveText(
    "$2,000",
  );
  await dialog.getByRole("button", { name: "Send request" }).click();

  await expect(dialog.getByLabel("Payment page")).toHaveValue(
    /\/portal\/payments\/[A-Za-z0-9]{20}$/,
  );
  await dialog.getByRole("button", { name: "Done" }).click();

  const row = page.getByRole("row", {
    name: /Homepage design and 1 more service/,
  });
  await expect(row).toContainText("$2,000");
  await expect(row).toContainText("Awaiting payment");

  await row
    .getByRole("button", {
      name: "Cancel the request for Homepage design and 1 more service",
    })
    .click();
  await page.getByRole("button", { name: "Cancel request" }).click();
  await expect(row).toContainText("Canceled");
});

test("an admin back-fills a paid payment request, and the client sees it paid in billing", async ({
  page,
}) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const client = await seedBilledClient("Ada");

  await signIn(page, admin, adminClientHref(client.uid));
  await expect(
    page.getByRole("heading", { level: 1, name: "Ada" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Request payment" }).click();
  const dialog = page.getByRole("dialog", { name: "Request a payment" });
  await dialog.getByLabel("Service 1", { exact: true }).fill("Logo refresh");
  await dialog.getByLabel("Amount 1 (USD)").fill("900");
  await dialog.getByRole("combobox", { name: "Status" }).click();
  await page
    .getByRole("option", { name: "Already paid outside Stripe" })
    .click();
  await dialog.getByLabel("Paid on").fill("2024-06-10");
  await dialog.getByRole("button", { name: "Record as paid" }).click();
  await expect(dialog.getByText(/Recorded as paid/)).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();

  await page.context().clearCookies();
  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL(routes.portal);
  await page.goto(routes.portalBilling);
  const row = page.getByRole("row", { name: /Logo refresh/ });
  await expect(row).toContainText("Recorded by the studio");
  await expect(row).toContainText("$900");
  await expect(row).toContainText("Paid");
});

test("a client is told about a payment request and pays it from its page", async ({
  page,
}) => {
  await stubStripeJs(page);
  const client = await seedClient("Grace");
  const requestId = await seedPaymentRequest({ uid: client.uid });

  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL("/portal");

  const banner = page.getByRole("region", { name: dueMessage });
  await expect(banner).toBeVisible();
  await openSidebar(page);
  await expect(
    page.getByRole("link", { name: "Payments (1 due)" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await banner.getByRole("link", { name: "View details" }).click();
  await expect(page).toHaveURL(`/portal/payments/${requestId}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Payment request" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Homepage design/ }),
  ).toContainText("$1,200");
  await expect(page.getByRole("row", { name: /Total/ })).toContainText(
    "$2,000",
  );
  await expect(page.getByText("Due before we start the build.")).toBeVisible();

  // Pay shows above the services and below them; the top one opens Checkout.
  const payButtons = page.getByRole("button", { name: "Pay $2,000" });
  await expect(payButtons).toHaveCount(2);
  await payButtons.first().click();
  const checkout = page.getByRole("dialog", {
    name: "Pay $2,000 to Studio Artemis",
  });
  await expect(checkout.getByTestId("stripe-checkout")).toHaveText(
    fakeClientSecret,
  );
});

test("a paid request stays in the client's payments without a reminder", async ({
  page,
}) => {
  const client = await seedClient("Linus");
  const requestId = await seedPaymentRequest({
    uid: client.uid,
    status: "paid",
  });

  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL("/portal");
  await expect(page.getByRole("region", { name: dueMessage })).toHaveCount(0);

  await page.goto("/portal/payments");
  const entry = page.getByRole("listitem").filter({
    has: page.getByRole("link", { name: "Homepage design and 1 more service" }),
  });
  await expect(entry).toContainText("Paid");
  await expect(
    page.getByRole("link", { name: client.paymentDescription }),
  ).toBeVisible();

  // A paid row also carries its receipt link.
  await entry
    .getByRole("link", { name: "Homepage design and 1 more service" })
    .click();
  await expect(page).toHaveURL(`/portal/payments/${requestId}`);
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Pay / })).toHaveCount(0);
});

test("a client can't open another client's payment request", async ({
  page,
}) => {
  const ada = await seedClient("Ada");
  const grace = await seedClient("Grace");
  const gracesRequest = await seedPaymentRequest({ uid: grace.uid });

  await signIn(page, { email: ada.email, password: testPassword });
  await expect(page).toHaveURL("/portal");

  await page.goto(`/portal/payments/${gracesRequest}`);
  await expect(
    page.getByRole("heading", { name: "We couldn't find that" }),
  ).toBeVisible();
});

test("a client follows a billed change to the payment request that covers it", async ({
  page,
}) => {
  const client = await seedClient("Ada");
  const where = `Booking page ${uniqueSuffix()}`;
  const workItemId = await seedWorkItem({
    uid: client.uid,
    where,
    kind: "feature",
    change: "Add online booking.",
  });
  const requestId = await seedPaymentRequest({
    uid: client.uid,
    workItemIds: [workItemId],
  });

  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL("/portal");
  await page.goto(portalRequestsHref("changes"));

  // Phones get cards and wider screens a table; only one shows at a time.
  await page
    .getByRole("link", {
      name: `Awaiting payment: see the payment request for ${where}`,
    })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(portalPaymentHref(requestId));
  const covered = page.getByRole("list", {
    name: "Changes this request covers",
  });
  await expect(covered).toContainText(where);
  await expect(covered).toContainText("Feature");
});
