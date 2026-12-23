import { expect, test } from "@playwright/test";
import { newAccount, signIn, signUp, testPassword } from "./support/accounts";
import { seedClient, seedWorkItem } from "./support/emulators";

test("a client sees their own request and payment, never another client's", async ({
  page,
}) => {
  const ada = await seedClient("Ada");
  const grace = await seedClient("Grace");
  await signIn(page, { email: ada.email, password: testPassword });
  await expect(page).toHaveURL("/portal");

  await expect(page.getByText("Quote sent").first()).toBeVisible();
  await expect(page.getByText(ada.paymentDescription)).toBeVisible();
  await expect(page.getByText(grace.paymentDescription)).toHaveCount(0);

  await page.getByRole("link", { name: "All requests" }).click();
  await expect(page).toHaveURL("/portal/requests");
  await page.getByRole("link", { name: "Web application" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Web application" }),
  ).toBeVisible();
  await expect(page.getByText(ada.company).first()).toBeVisible();

  await page.goto("/portal/billing");
  await expect(page.getByText(ada.paymentDescription)).toBeVisible();
  await expect(page.getByText(grace.paymentDescription)).toHaveCount(0);

  await page.goto(`/portal/requests/${grace.requestId}`);
  await expect(
    page.getByRole("heading", { name: "We couldn't find that" }),
  ).toBeVisible();
  await expect(page.getByText(grace.company)).toHaveCount(0);
});

test("a new client sees empty states and the plans", async ({ page }) => {
  await signUp(page, newAccount("Lin Wei"));
  await expect(page).toHaveURL("/portal");

  await expect(
    page.getByRole("heading", { name: "No requests yet" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "No payments yet" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Manage services" }).click();
  await expect(page).toHaveURL("/portal/services");
  await expect(
    page.getByRole("heading", { name: "No monthly services" }),
  ).toBeVisible();

  await page.goto("/portal/billing");
  await expect(
    page.getByRole("heading", { level: 1, name: "Billing" }),
  ).toBeVisible();
  // The studio sets up plans from the admin; clients can't pick one here.
  await expect(
    page.getByRole("heading", { name: "Monthly plans" }),
  ).toHaveCount(0);
});

test("a client asks for a change and sees it on their own list", async ({
  page,
}) => {
  const ada = await seedClient("Ada");
  const grace = await seedClient("Grace");
  const adaItem = `Swap the hero photo for ${ada.company}`;
  const graceItem = `Swap the hero photo for ${grace.company}`;
  await seedWorkItem({ uid: ada.uid, change: adaItem });
  await seedWorkItem({ uid: grace.uid, change: graceItem });
  await signIn(page, { email: ada.email, password: testPassword });
  await expect(page).toHaveURL("/portal");

  // Old links to the change list land on its tab of the Requests page.
  await page.goto("/portal/work-items");
  await expect(page).toHaveURL("/portal/requests?tab=changes");
  await page
    .getByRole("navigation", { name: "Request type" })
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page).toHaveURL("/portal/requests");
  await expect(
    page.getByRole("heading", { level: 1, name: "Requests" }),
  ).toBeVisible();
  // The two cards above the tabs switch between them.
  const requestTabs = page.getByRole("navigation", { name: "Request type" });
  await page
    .getByRole("link", { name: "Request a change or report a bug" })
    .click();
  await expect(page).toHaveURL("/portal/requests?tab=changes");
  await expect(
    requestTabs.getByRole("link", { name: "Changes & bugs" }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Start a new project" }).click();
  await expect(page).toHaveURL("/portal/requests");
  await expect(
    requestTabs.getByRole("link", { name: "Projects" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("link", { name: "Start a project" }).first(),
  ).toHaveAttribute("href", "/start-project");
  await requestTabs.getByRole("link", { name: "Changes & bugs" }).click();
  await expect(page).toHaveURL("/portal/requests?tab=changes");
  // Phones get cards and wider screens a table; only one shows at a time.
  const visibleText = (text: string) =>
    page.getByText(text).filter({ visible: true });
  await expect(visibleText(adaItem)).toBeVisible();
  await expect(page.getByText(graceItem)).toHaveCount(0);

  await page.getByRole("button", { name: "Report a bug" }).click();
  const dialog = page.getByRole("dialog", { name: "Report a bug" });
  await expect(dialog.getByRole("combobox", { name: "Type" })).toHaveText(
    "Bug",
  );
  await dialog.getByLabel("Where").fill("Header + footer");
  await dialog
    .getByLabel("Exact change")
    .fill("Make the phone number tappable.");
  await dialog.getByRole("button", { name: "Send request" }).click();
  await expect(dialog.getByRole("status")).toHaveText(
    "Added to your list as To do.",
  );
  await expect(dialog.getByLabel("Where")).toHaveValue("");
  await page.keyboard.press("Escape");

  const added = page
    .getByRole("row")
    .or(page.getByRole("listitem"))
    .filter({ hasText: "Make the phone number tappable." })
    .filter({ visible: true });
  await expect(added).toContainText("To do");
  await expect(added).toContainText("Bug");
  await expect(added).toContainText("Header + footer");
});
