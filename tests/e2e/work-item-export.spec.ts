import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { adminClientHref, portalRequestsHref, routes } from "@/lib/routes";
import {
  newAccount,
  signIn,
  testPassword,
  uniqueSuffix,
} from "./support/accounts";
import {
  createAdminAccount,
  seedBilledClient,
  seedClient,
  seedWorkItem,
} from "./support/emulators";

const header =
  "Order,Priority,Status,Type,Where,Exact change,Done when / dependency";

// Excel needs the byte order mark; the comparisons don't.
const downloadCsv = async (page: Page) => {
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CSV" }).click();
  const download = await downloading;
  const csv = await readFile(await download.path(), "utf8");
  return {
    filename: download.suggestedFilename(),
    lines: csv.replace(/^﻿/, "").split("\r\n"),
  };
};

const today = () => new Date().toISOString().slice(0, 10);

test("a client downloads their list as a CSV sheet", async ({ page }) => {
  const ada = await seedClient("Ada");
  const where = `Header ${uniqueSuffix()}`;
  await seedWorkItem({
    uid: ada.uid,
    order: 2,
    where,
    change: "Make the phone number tappable.",
    doneWhen: "It starts a call on phones.",
    priority: "next",
    kind: "bug",
    status: "to_do",
  });
  await seedWorkItem({
    uid: ada.uid,
    order: 1,
    where: "Home + Services",
    change: "Swap the hero photo.",
  });
  const other = await seedClient("Grace");
  await seedWorkItem({ uid: other.uid, change: "Grace's own change." });

  await signIn(page, { email: ada.email, password: testPassword });
  await expect(page).toHaveURL(routes.portal);
  await page.goto(portalRequestsHref("changes"));
  const { filename, lines } = await downloadCsv(page);

  expect(filename).toBe(`work-items-${today()}.csv`);
  expect(lines).toEqual([
    header,
    "1,Quick win,In progress,Content,Home + Services,Swap the hero photo.,New photo shows on phones.",
    `2,Next,To do,Bug,${where},Make the phone number tappable.,It starts a call on phones.`,
  ]);
});

test("a client with no items has nothing to download", async ({ page }) => {
  const ada = await seedClient("Ada");

  await signIn(page, { email: ada.email, password: testPassword });
  await expect(page).toHaveURL(routes.portal);
  await page.goto(portalRequestsHref("changes"));

  await expect(page.getByText("No changes requested yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download CSV" })).toHaveCount(0);
});

test("an admin downloads a client's list from the client page", async ({
  page,
}) => {
  const ada = await seedBilledClient("Ada");
  await seedWorkItem({
    uid: ada.uid,
    where: "Pricing",
    change: "Add the care plan.",
    status: "done",
  });
  const admin = newAccount("Studio Owner");
  await createAdminAccount(admin);

  await signIn(page, admin, adminClientHref(ada.uid));
  await expect(page).toHaveURL(adminClientHref(ada.uid));
  const { filename, lines } = await downloadCsv(page);

  expect(filename).toBe(`work-items-ada-${today()}.csv`);
  expect(lines).toEqual([
    header,
    "1,Quick win,Done,Content,Pricing,Add the care plan.,New photo shows on phones.",
  ]);
});
