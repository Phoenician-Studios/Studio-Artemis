import { expect, type Page, test } from "@playwright/test";
import { adminClientHref, adminWorkItemsHref, routes } from "@/lib/routes";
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
  seedWorkItem,
} from "./support/emulators";
import { openSidebar } from "./support/sidebar";

// Phones get cards and wider screens a table; only one shows at a time.
const visibleItem = (page: Page, text: string) =>
  page
    .getByRole("row")
    .or(page.getByRole("listitem"))
    .filter({ hasText: text })
    .filter({ visible: true });

const signInAsAdmin = async (page: Page, returnTo: string) => {
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  await signIn(page, admin, returnTo);
  await expect(page).toHaveURL(returnTo);
};

test("an admin moves an item along and the client sees its new status", async ({
  page,
}) => {
  const ada = await seedBilledClient("Ada");
  const where = `Pricing ${uniqueSuffix()}`;
  await seedWorkItem({
    uid: ada.uid,
    where,
    change: "Add the care plan.",
    status: "to_do",
  });

  await signInAsAdmin(page, adminWorkItemsHref({ client: ada.uid }));
  await expect(
    page.getByRole("heading", { level: 2, name: "Ada" }),
  ).toBeVisible();
  const status = page.getByRole("combobox", { name: `Status of ${where}` });
  await expect(status).toHaveText("To do");
  await status.click();
  await page.getByRole("option", { name: "Ready for review" }).click();
  await expect(status).toBeEnabled();

  await page.reload();
  await expect(status).toHaveText("Ready for review");

  await page.context().clearCookies();
  await signIn(page, { email: ada.email, password: testPassword });
  await expect(page).toHaveURL("/portal");
  await page.goto("/portal/requests?tab=changes");
  await expect(visibleItem(page, where)).toContainText("Ready for review");
});

test("an admin filters the list by status", async ({ page }) => {
  const ada = await seedBilledClient("Ada");
  const openWhere = `Header ${uniqueSuffix()}`;
  const doneWhere = `Footer ${uniqueSuffix()}`;
  await seedWorkItem({ uid: ada.uid, where: openWhere, change: "Open item." });
  await seedWorkItem({
    uid: ada.uid,
    where: doneWhere,
    change: "Finished item.",
    status: "done",
  });

  await signInAsAdmin(page, adminWorkItemsHref({ client: ada.uid }));
  await expect(visibleItem(page, openWhere)).toBeVisible();
  await expect(visibleItem(page, doneWhere)).toHaveCount(0);

  await page
    .getByRole("navigation", { name: "Filter by status" })
    .getByRole("link", { name: "Done", exact: true })
    .click();
  await expect(page).toHaveURL(
    adminWorkItemsHref({ client: ada.uid, status: "done" }),
  );
  await expect(visibleItem(page, doneWhere)).toBeVisible();
  await expect(visibleItem(page, openWhere)).toHaveCount(0);
});

test("an admin opens the changes tab, and old work items links land on it", async ({
  page,
}) => {
  const ada = await seedBilledClient("Ada");
  await seedWorkItem({ uid: ada.uid, change: "Swap the hero photo." });

  await signInAsAdmin(page, routes.admin);
  await page
    .getByRole("navigation", { name: "Request type" })
    .getByRole("link", { name: "Changes & bugs" })
    .click();
  await expect(page).toHaveURL(adminWorkItemsHref());
  await openSidebar(page);
  await expect(
    page
      .getByRole("navigation", { name: "Admin", exact: true })
      .getByRole("link", { name: "Requests" }),
  ).toHaveAttribute("aria-current", "page");

  await page.goto(`${routes.adminWorkItems}?client=${ada.uid}`);
  await expect(page).toHaveURL(adminWorkItemsHref({ client: ada.uid }));
  await expect(
    page.getByRole("heading", { level: 2, name: "Ada" }),
  ).toBeVisible();
});

test("an admin adds, edits and deletes items on a client's page", async ({
  page,
}) => {
  const ada = await seedBilledClient("Ada");
  const where = `Contact ${uniqueSuffix()}`;

  await signInAsAdmin(page, adminClientHref(ada.uid));
  await page.getByRole("button", { name: "Add item" }).click();
  const addDialog = page.getByRole("dialog", { name: "Add a work item" });
  await addDialog.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "In progress" }).click();
  await addDialog.getByLabel("Where").fill(where);
  await addDialog.getByLabel("Exact change").fill("Fix the form's error.");
  await addDialog.getByRole("button", { name: "Add item" }).click();
  await expect(addDialog.getByRole("status")).toHaveText(
    "Added to the end of the list.",
  );
  await page.keyboard.press("Escape");

  const added = visibleItem(page, where);
  await expect(added).toContainText("Fix the form's error.");
  await expect(
    added.getByRole("combobox", { name: `Status of ${where}` }),
  ).toHaveText("In progress");

  await added.getByRole("button", { name: `Edit ${where}` }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit work item" });
  await editDialog
    .getByLabel("Exact change")
    .fill("Show the form's error under each field.");
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(editDialog).toBeHidden();
  await expect(visibleItem(page, where)).toContainText(
    "Show the form's error under each field.",
  );

  await visibleItem(page, where)
    .getByRole("button", { name: `Delete ${where}` })
    .click();
  const confirm = page.getByRole("alertdialog", {
    name: "Delete this work item?",
  });
  await confirm.getByRole("button", { name: "Delete item" }).click();
  await expect(confirm).toBeHidden();
  await expect(visibleItem(page, where)).toHaveCount(0);
  await expect(page.getByText(/No work items yet/)).toBeVisible();
});

test("an admin bills two items in one payment request", async ({ page }) => {
  const ada = await seedBilledClient("Ada");
  const headerWhere = `Header ${uniqueSuffix()}`;
  const menuWhere = `Menu ${uniqueSuffix()}`;
  await seedWorkItem({
    uid: ada.uid,
    where: headerWhere,
    kind: "feature",
    change: "Add the phone number.",
  });
  await seedWorkItem({
    uid: ada.uid,
    order: 2,
    where: menuWhere,
    kind: "bug",
    change: "Fix the menu on phones.",
  });

  await signInAsAdmin(page, adminClientHref(ada.uid));
  for (const where of [headerWhere, menuWhere]) {
    await visibleItem(page, where)
      .getByRole("checkbox", { name: `Select ${where} to bill` })
      .check();
  }
  await page.getByRole("button", { name: "Bill selected (2)" }).click();

  const dialog = page.getByRole("dialog", { name: "Request a payment" });
  await expect(dialog.getByLabel("Service 1", { exact: true })).toHaveValue(
    "Feature: Add the phone number.",
  );
  await expect(dialog.getByLabel("Service 2", { exact: true })).toHaveValue(
    "Bug: Fix the menu on phones.",
  );
  await dialog.getByLabel("Amount 1 (USD)").fill("300");
  await dialog.getByLabel("Amount 2 (USD)").fill("150");
  await dialog.getByRole("button", { name: "Send request" }).click();
  await expect(dialog.getByLabel("Payment page")).toHaveValue(
    /\/portal\/payments\/[A-Za-z0-9]{20}$/,
  );
  await dialog.getByRole("button", { name: "Done" }).click();

  const request = page.getByRole("row", {
    name: /Feature: Add the phone number\. and 1 more service/,
  });
  await expect(request).toContainText("$450");
  await expect(request).toContainText("Covers 2 changes");
  for (const where of [headerWhere, menuWhere]) {
    const item = visibleItem(page, where);
    await expect(item).toContainText("Awaiting payment");
    await expect(
      item.getByRole("checkbox", { name: `Select ${where} to bill` }),
    ).toHaveCount(0);
  }
  await expect(
    page.getByRole("button", { name: "Bill selected (0)" }),
  ).toBeDisabled();
});
