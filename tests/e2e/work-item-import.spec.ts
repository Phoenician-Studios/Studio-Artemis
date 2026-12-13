import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { adminClientHref, portalRequestsHref, routes } from "@/lib/routes";
import {
  buildClientSheetXlsx,
  workItemFixturePath,
  xlsxMimeType,
} from "../fixtures/work-items/client-sheet-xlsx";
import { newAccount, signIn, testPassword } from "./support/accounts";
import {
  createAdminAccount,
  seedBilledClient,
  seedClient,
} from "./support/emulators";

// Phones get cards and wider screens a table; only one shows at a time.
// Scoped to the page or the dialog, since the preview lists items too.
const visibleItem = (scope: Page | Locator, text: string) =>
  scope
    .getByRole("row")
    .or(scope.getByRole("listitem"))
    .filter({ hasText: text })
    .filter({ visible: true });

const signInAsClient = async (page: Page) => {
  const client = await seedClient("Ada");
  await signIn(page, { email: client.email, password: testPassword });
  await expect(page).toHaveURL(routes.portal);
  await page.goto(portalRequestsHref("changes"));
};

const openImportDialog = async (page: Page) => {
  await page.getByRole("button", { name: "Import a sheet" }).click();
  return page.getByRole("dialog", { name: "Import a sheet" });
};

test("a client imports their sheet and every item starts as To do", async ({
  page,
}) => {
  await signInAsClient(page);
  const dialog = await openImportDialog(page);

  await dialog
    .getByLabel("Spreadsheet")
    .setInputFiles(workItemFixturePath("client-sheet.csv"));
  await dialog.getByRole("button", { name: "Preview" }).click();
  await expect(
    dialog.getByText("4 items are ready to import. Skipped 1 blank row."),
  ).toBeFocused();
  await expect(
    visibleItem(dialog, "Make the phone number tappable"),
  ).toContainText("To do");

  await dialog.getByRole("button", { name: "Import 4 items" }).click();
  await expect(dialog.getByRole("status")).toHaveText(
    "Imported 4 items. They're on your list as To do.",
  );
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();

  const tappable = visibleItem(page, "Make the phone number tappable");
  await expect(tappable).toContainText("Header + footer");
  await expect(tappable).toContainText("To do");
  await expect(visibleItem(page, "Add a second care plan card.")).toContainText(
    "Later",
  );
  await expect(visibleItem(page, "Preferred time")).toContainText("To do");
});

test("a sheet with bad rows shows each row's problem", async ({ page }) => {
  await signInAsClient(page);
  // The feature form hands off to the import for a whole list.
  await page.getByRole("button", { name: "Request a feature" }).click();
  const featureDialog = page.getByRole("dialog", { name: "Request a feature" });
  await featureDialog
    .getByRole("button", { name: "Bulk upload from a sheet" })
    .click();
  await expect(featureDialog).toBeHidden();
  const dialog = page.getByRole("dialog", { name: "Import a sheet" });

  await dialog
    .getByLabel("Spreadsheet")
    .setInputFiles(workItemFixturePath("bad-rows.csv"));
  await dialog.getByRole("button", { name: "Preview" }).click();

  await expect(
    dialog.getByText(
      "1 item is ready to import. 4 rows have problems and will be left out.",
    ),
  ).toBeVisible();
  const errors = dialog.getByRole("list", { name: "Rows left out" });
  await expect(errors.getByRole("listitem")).toHaveText([
    "Row 2: Priority 'Urgent' isn't one of Quick win, Next, Later.",
    "Row 3: Status 'Started' isn't one of To do, In progress, Blocked, Ready for review, Done, Won't do.",
    "Row 4: Where is blank.",
    "Row 5: Order 'x' isn't a whole number from 1.",
  ]);

  await dialog.getByRole("button", { name: "Import 1 item" }).click();
  await expect(dialog.getByRole("status")).toHaveText(/Imported 1 item\./);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(visibleItem(page, "Update the copyright line.")).toBeVisible();
  await expect(page.getByText("Swap the hero photo.")).toHaveCount(0);
});

test("a client downloads the template", async ({ page }) => {
  await signInAsClient(page);
  const dialog = await openImportDialog(page);

  const downloading = page.waitForEvent("download");
  await dialog.getByRole("link", { name: "Download the template" }).click();
  const download = await downloading;

  expect(download.suggestedFilename()).toBe("work-items-template.csv");
  const template = await readFile(await download.path(), "utf8");
  expect(template.replace(/^﻿/, "")).toBe(
    "Order,Priority,Status,Type,Where,Exact change,Done when / dependency",
  );
});

test("an admin imports an Excel sheet for a client and keeps its statuses", async ({
  page,
}) => {
  const ada = await seedBilledClient("Ada");
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);
  await signIn(page, admin, adminClientHref(ada.uid));
  await expect(page).toHaveURL(adminClientHref(ada.uid));
  const dialog = await openImportDialog(page);
  await expect(dialog).toContainText("Add items to Ada's list");

  await dialog.getByLabel("Spreadsheet").setInputFiles({
    name: "assignments.xlsx",
    mimeType: xlsxMimeType,
    buffer: await buildClientSheetXlsx(),
  });
  await dialog.getByRole("button", { name: "Preview" }).click();
  await expect(dialog.getByText(/4 items are ready to import/)).toBeVisible();
  await dialog.getByRole("button", { name: "Import 4 items" }).click();
  await expect(dialog.getByRole("status")).toHaveText(
    "Imported 4 items. They're at the end of Ada's list.",
  );
  await dialog.getByRole("button", { name: "Done" }).click();

  const statusOf = (where: string) =>
    visibleItem(page, where).getByRole("combobox", {
      name: `Status of ${where}`,
    });
  await expect(statusOf("Header + footer")).toHaveText("In progress");
  await expect(statusOf("Contact")).toHaveText("Done");
  await expect(statusOf("Pricing")).toHaveText("To do");
});
