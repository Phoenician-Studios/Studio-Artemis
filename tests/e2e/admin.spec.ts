import { expect, type Locator, test } from "@playwright/test";
import { adminClientHref, adminRequestHref, routes } from "@/lib/routes";
import {
  newAccount,
  signIn,
  signOut,
  signUp,
  testPassword,
  uniqueSuffix,
} from "./support/accounts";
import { openSidebar } from "./support/app-shell";
import {
  createAdminAccount,
  seedBilledClient,
  seedClient,
  seedGuestCustomPlan,
  seedGuestProjectRequest,
} from "./support/emulators";

// Runs against the emulators; Stripe calls go to the stand-in started by
// playwright.config.ts, which hands out fake Checkout links.
test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/admin");

  await expect(page).toHaveURL("/sign-in?next=%2Fadmin");
});

test("clients without the admin claim get a 404", async ({ page }) => {
  await signUp(page, newAccount());
  await expect(page).toHaveURL("/portal");

  await page.goto("/admin");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Requests" }),
  ).toHaveCount(0);
});

test("an admin signing in reaches the admin area from the portal", async ({
  page,
}) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);

  await signIn(page, admin);
  await expect(page).toHaveURL("/portal");
  await openSidebar(page);
  await page.getByRole("link", { name: "Admin", exact: true }).click();

  await expect(page).toHaveURL("/admin");
  await expect(
    page.getByRole("heading", { level: 1, name: "Requests" }),
  ).toBeVisible();
});

test("an admin sets up a monthly plan from a client's page", async ({
  page,
}) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const client = await seedBilledClient("Linus");

  await signIn(page, admin, "/admin/clients");
  await expect(
    page.getByRole("heading", { level: 1, name: "Clients" }),
  ).toBeVisible();
  await page
    .getByRole("row", { name: new RegExp(client.email) })
    .getByRole("link")
    .click();

  await expect(
    page.getByRole("heading", { level: 1, name: "Linus" }),
  ).toBeVisible();
  const plan = page.getByRole("row", { name: /Website care/ });
  await expect(plan).toContainText("$80/mo");

  await page.getByRole("button", { name: "Set up monthly plan" }).click();
  const dialog = page.getByRole("dialog", { name: "Set up a monthly plan" });
  await dialog.getByLabel("Monthly amount (USD, before tax)").fill("120");
  await dialog.getByLabel("Plan name").fill("AI assistant care");
  await dialog.getByRole("button", { name: "Send to portal" }).click();
  await expect(dialog.getByLabel("Billing page")).toHaveValue(
    /\/portal\/billing$/,
  );
  await dialog.getByRole("button", { name: "Done" }).click();

  const request = page.getByRole("row", { name: /AI assistant care/ });
  await expect(request).toContainText("$120/mo");
  await expect(request).toContainText("Pending");

  await request
    .getByRole("button", { name: "Withdraw AI assistant care" })
    .click();
  await page.getByRole("button", { name: "Withdraw plan" }).click();
  await expect(request).toContainText("Canceled");
  // Admins can still edit a canceled plan, but not withdraw it again.
  await expect(
    request.getByRole("button", { name: "Withdraw AI assistant care" }),
  ).toHaveCount(0);
});

// Clicks the far end of a row, away from the name link in its first cell.
const clickRowEnd = async (row: Locator) => {
  const box = await row.boundingBox();
  if (!box) throw new Error("The row is not on screen.");
  await row.click({ position: { x: box.width - 24, y: box.height / 2 } });
};

test("an admin opens a request or a client by tapping anywhere on its row", async ({
  page,
}) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const suffix = uniqueSuffix();
  const request = {
    id: `e2e-row-${suffix}`,
    name: `Row ${suffix}`,
    email: `row-${suffix}@example.com`,
  };
  await seedGuestProjectRequest(request);
  const client = await seedBilledClient("Tapper");

  await signIn(page, admin, "/admin");
  await clickRowEnd(page.getByRole("row", { name: new RegExp(request.email) }));
  // A project without a name is titled by its services.
  await expect(
    page.getByRole("heading", { level: 1, name: "Web application" }),
  ).toBeVisible();
  await expect(
    page.getByText(`${request.name}, Hopper Logistics`),
  ).toBeVisible();

  await page.goto("/admin/clients");
  await clickRowEnd(page.getByRole("row", { name: new RegExp(client.email) }));
  await expect(
    page.getByRole("heading", { level: 1, name: "Tapper" }),
  ).toBeVisible();
});

test.describe("an admin", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("changes a request's status and creates a payment link", async ({
    page,
  }) => {
    const admin = newAccount("Studio Owner");
    await createAdminAccount(admin);
    const suffix = uniqueSuffix();
    const client = {
      id: `e2e-request-${suffix}`,
      name: `Grace ${suffix}`,
      email: `grace-${suffix}@example.com`,
    };
    await seedGuestProjectRequest(client);

    await signIn(page, admin, "/admin");
    await expect(page).toHaveURL("/admin");
    await page.getByRole("link", { name: "New", exact: true }).click();
    await expect(page).toHaveURL("/admin?status=new");
    await page.getByRole("link", { name: client.name }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Web application" }),
    ).toBeVisible();
    await expect(
      page.getByText(`${client.name}, Hopper Logistics`),
    ).toBeVisible();
    await page.getByRole("combobox", { name: "Status" }).click();
    await page.getByRole("option", { name: "Contacted" }).click();
    await expect(page.getByRole("combobox", { name: "Status" })).toBeEnabled();

    await page.reload();
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveText(
      "Contacted",
    );

    await page.getByRole("button", { name: "Request payment" }).click();
    await page.getByRole("button", { name: "Use SOW phases" }).click();
    const depositLines = [
      { number: 1, amount: "875" },
      { number: 2, amount: "1,000" },
      { number: 3, amount: "300" },
      { number: 4, amount: "200" },
    ];
    for (const { number, amount } of depositLines) {
      await page
        .getByRole("group", { name: `Line ${number}` })
        .getByLabel("Amount (USD, before tax)")
        .fill(amount);
    }
    await page.getByRole("button", { name: "Create link" }).click();

    const link = page.getByLabel("Checkout link");
    await expect(link).toHaveValue(
      /^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_e2e_\d+$/,
    );
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();

    const payment = page.getByRole("row", {
      name: /Discovery & UI\/UX Design \+ Custom Engineering/,
    });
    await expect(payment).toContainText("$2,375");
    await expect(payment).toContainText("Awaiting payment");

    await page.getByRole("link", { name: "All requests" }).click();
    await page.getByRole("link", { name: "Contacted", exact: true }).click();
    await expect(page.getByRole("link", { name: client.name })).toBeVisible();
  });

  test("sets up a monthly plan at a price for one client", async ({ page }) => {
    const admin = newAccount("Studio Owner");
    await createAdminAccount(admin);
    const suffix = uniqueSuffix();
    const client = {
      id: `e2e-request-${suffix}`,
      name: `Grace ${suffix}`,
      email: `grace-${suffix}@example.com`,
    };
    await seedGuestProjectRequest(client);

    await signIn(page, admin, adminRequestHref(client.id));
    await page.getByRole("button", { name: "Set up monthly plan" }).click();
    await page.getByLabel("Monthly amount (USD, before tax)").fill("80");
    await page.getByLabel("Plan name").fill("Website care");
    await page.getByRole("button", { name: "Create link" }).click();

    await expect(page.getByLabel("Checkout link")).toHaveValue(
      /^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_e2e_\d+$/,
    );
  });

  test("changes the amount of a client's monthly plan", async ({ page }) => {
    const admin = newAccount("Studio Owner");
    await createAdminAccount(admin);
    const suffix = uniqueSuffix();
    const client = {
      id: `e2e-request-${suffix}`,
      name: `Grace ${suffix}`,
      email: `grace-${suffix}@example.com`,
    };
    await seedGuestProjectRequest(client);
    await seedGuestCustomPlan(client.id);

    await signIn(page, admin, adminRequestHref(client.id));
    const plan = page.getByRole("row", { name: /Website care/ });
    await expect(plan).toContainText("$80/mo");
    await expect(plan).toContainText("Active");

    await plan
      .getByRole("button", { name: "Change amount of Website care" })
      .click();
    await page.getByLabel("New monthly amount (USD, before tax)").fill("95");
    await page.getByRole("button", { name: "Change amount" }).click();

    await expect(page.getByRole("status")).toContainText("Saved");
  });
});

test("an admin adds a project to a client, and the client sees it", async ({
  page,
}) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  // Seeded with one quoted request, whose company starts the form.
  const client = await seedBilledClient("Margaret");

  await signIn(page, admin, adminClientHref(client.uid));
  await expect(
    page.getByRole("heading", { level: 1, name: "Margaret" }),
  ).toBeVisible();
  const projects = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Project requests" }) });
  await expect(projects.getByRole("row", { name: /Won/ })).toHaveCount(0);

  await projects.getByRole("button", { name: "Add project" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a project" });
  await expect(dialog.getByLabel("Company")).toHaveValue(client.company);
  await dialog.getByLabel("Project name (optional)").fill("Booking app");
  await dialog.getByRole("checkbox", { name: "Mobile app" }).click();
  await dialog
    .getByLabel("What the project covers")
    .fill("An iOS and Android booking app.");
  await dialog.getByRole("button", { name: "Add project" }).click();

  await expect(dialog).toBeHidden();
  await expect(projects.getByRole("row", { name: /Won/ })).toHaveCount(1);

  await page.context().clearCookies();
  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL(routes.portal);
  await page.goto(routes.portalRequests);
  // The client sees the project's name and, once won, where its work stands.
  await expect(
    page.getByRole("listitem").filter({ hasText: "Booking app" }),
  ).toContainText("In progress");
});

test("an admin back-fills a past project and its payment, and the client sees it in billing", async ({
  page,
}) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const client = await seedBilledClient("Katherine");

  await signIn(page, admin, adminClientHref(client.uid));
  const projects = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Project requests" }) });
  await projects.getByRole("button", { name: "Add project" }).click();
  const dialog = page.getByRole("dialog", { name: "Add a project" });
  await dialog.getByRole("checkbox", { name: "Website" }).click();
  await dialog.getByLabel("What the project covers").fill("The 2024 site.");
  await dialog.getByLabel("Project date").fill("2024-03-05");
  await dialog.getByRole("button", { name: "Add project" }).click();
  await expect(dialog).toBeHidden();

  await projects.getByRole("row", { name: /Won/ }).getByRole("link").click();
  // The client page's table also shows the date until navigation finishes,
  // so match only the project page's details list.
  await expect(
    page.getByRole("definition").filter({ hasText: "Mar 5, 2024" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Record payment" }).click();
  const payment = page.getByRole("dialog", { name: "Record a payment" });
  await payment.getByLabel("Amount").fill("1,500");
  await payment.getByLabel("Paid on").fill("2024-03-20");
  await payment.getByLabel("Note (optional)").fill("Bank transfer");
  await payment.getByRole("button", { name: "Record payment" }).click();
  await expect(payment).toBeHidden();
  await expect(page.getByText("$1,500", { exact: true }).first()).toBeVisible();

  await page.context().clearCookies();
  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL(routes.portal);
  await page.goto(routes.portalBilling);
  const row = page.getByRole("row", { name: /Bank transfer/ });
  await expect(row).toContainText("Recorded by the studio");
  await expect(row).toContainText("$1,500");
});

test("an admin edits and deletes a project", async ({ page }) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const suffix = uniqueSuffix();
  const request = {
    id: `e2e-edit-${suffix}`,
    name: `Edith ${suffix}`,
    email: `edith-${suffix}@example.com`,
  };
  await seedGuestProjectRequest(request);

  await signIn(page, admin, adminRequestHref(request.id));
  await page.getByRole("button", { name: "Edit project" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit project" });
  await expect(dialog.getByLabel("Company")).toHaveValue("Hopper Logistics");
  await dialog.getByLabel("Company").fill("Hopper Freight");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText(`${request.name}, Hopper Freight`, { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Delete project" }).click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete this project?",
  });
  await confirm.getByRole("button", { name: "Delete project" }).click();
  await expect(page).toHaveURL(routes.admin);
  await expect(
    page.getByRole("row", { name: new RegExp(request.email) }),
  ).toHaveCount(0);
});

test("an admin makes a client an admin from settings", async ({ page }) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  const client = await seedClient("Hedy");

  await signIn(page, admin, routes.adminSettings);
  await expect(page).toHaveURL(routes.adminSettings);
  await page.getByRole("textbox", { name: "Email" }).fill(client.email);
  await page.getByRole("button", { name: "Make admin" }).click();
  await expect(page.getByRole("status")).toContainText(
    `${client.email} is now an admin.`,
  );
  await signOut(page);

  await signIn(
    page,
    { email: client.email, password: testPassword },
    routes.admin,
  );
  await expect(page).toHaveURL(routes.admin);
  await expect(
    page.getByRole("heading", { level: 1, name: "Requests" }),
  ).toBeVisible();
});
