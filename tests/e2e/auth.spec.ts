import { expect, test } from "@playwright/test";
import {
  newAccount,
  signUp,
  submitSignInForm,
  submitSignUpForm,
} from "./support/accounts";

// Runs against the Firebase emulators (`npm run test:e2e` starts them).
test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/portal/billing");

  await expect(page).toHaveURL("/sign-in?next=%2Fportal%2Fbilling");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});

test("sign up, land on the portal, sign out and get redirected", async ({
  page,
}) => {
  await signUp(page, newAccount());

  await expect(page).toHaveURL("/portal");
  await expect(
    page.getByRole("heading", { name: "Welcome, Ada Lovelace" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  await page.goto("/portal");
  await expect(page).toHaveURL("/sign-in?next=%2Fportal");
});

test("sign in returns to the page that asked for it", async ({ page }) => {
  const account = newAccount();
  await signUp(page, account);
  await expect(page).toHaveURL("/portal");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  await page.goto("/portal/billing");
  await submitSignInForm(page, account);

  await expect(page).toHaveURL("/portal/billing");
  await expect(page.getByRole("heading", { name: "Billing" })).toBeVisible();
});

test("switching to sign-up keeps the page to return to", async ({ page }) => {
  await page.goto("/portal/billing");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL("/sign-up?next=%2Fportal%2Fbilling");

  await submitSignUpForm(page, newAccount());

  await expect(page).toHaveURL("/portal/billing");
});

test("a wrong password is explained", async ({ page }) => {
  const account = newAccount();
  await signUp(page, account);
  await expect(page).toHaveURL("/portal");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  await submitSignInForm(page, { ...account, password: "not the password" });

  // Next's route announcer is also an alert, so match on the message.
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "That email and password don't match." }),
  ).toBeVisible();
});
