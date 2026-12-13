import { expect, test } from "@playwright/test";
import {
  completeEmailVerification,
  newAccount,
  signOut,
  signUp,
  submitSignInForm,
  submitSignUpForm,
} from "./support/accounts";
import {
  findPasswordResetEmails,
  findVerificationEmails,
  verifyEmail,
} from "./support/emulators";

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

  await signOut(page);
  await expect(page).toHaveURL("/sign-in");

  await page.goto("/portal");
  await expect(page).toHaveURL("/sign-in?next=%2Fportal");
});

test("sign in returns to the page that asked for it", async ({ page }) => {
  const account = newAccount();
  await signUp(page, account);
  await expect(page).toHaveURL("/portal");
  await signOut(page);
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

  const account = newAccount();
  await submitSignUpForm(page, account);
  await completeEmailVerification(page, account);

  await expect(page).toHaveURL("/portal/billing");
});

test("a new account verifies its email before the portal opens", async ({
  page,
}) => {
  const account = newAccount();
  await page.goto("/sign-up");
  await submitSignUpForm(page, account);

  await expect(page).toHaveURL("/verify-email?next=%2Fportal");
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
  await expect
    .poll(async () => (await findVerificationEmails(account.email)).length)
    .toBe(1);

  // Continuing before the link is used comes back and says so. Waiting for
  // the message, not just the URL, means the check has finished before the
  // address is verified: otherwise it can land on the portal by itself.
  const continueLink = page.getByRole("link", {
    name: "I've verified it, continue",
  });
  await continueLink.click();
  await expect(page).toHaveURL("/verify-email?next=%2Fportal&check=1");
  // Next's route announcer is also an alert, so match on the message.
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Your address isn't verified yet." }),
  ).toBeVisible();

  await verifyEmail(account.email);
  await continueLink.click();
  await expect(page).toHaveURL("/portal");
  await expect(
    page.getByRole("heading", { name: "Welcome, Ada Lovelace" }),
  ).toBeVisible();
});

test("an unverified client can get a new verification link", async ({
  page,
}) => {
  const account = newAccount();
  await page.goto("/sign-up");
  await submitSignUpForm(page, account);
  await expect(page).toHaveURL("/verify-email?next=%2Fportal");
  // The URL changes before the sign-up form unmounts, and both pages have a
  // "Password" field, so wait for the verify page and scope to its form.
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
  const sendNewLink = page.getByRole("button", { name: "Send a new link" });
  const resendForm = page.locator("form").filter({ has: sendNewLink });

  await resendForm
    .getByLabel("Password", { exact: true })
    .fill(account.password);
  await sendNewLink.click();

  await expect(page.getByRole("status")).toContainText(
    `We've sent a new link to ${account.email}.`,
  );
  await expect
    .poll(async () => (await findVerificationEmails(account.email)).length)
    .toBe(2);
});

test("a wrong password is explained", async ({ page }) => {
  const account = newAccount();
  await signUp(page, account);
  await expect(page).toHaveURL("/portal");
  await signOut(page);
  await expect(page).toHaveURL("/sign-in");

  await submitSignInForm(page, { ...account, password: "not the password" });

  // Next's route announcer is also an alert, so match on the message.
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "That email and password don't match." }),
  ).toBeVisible();
});

// Next keeps visited pages alive and restores their state, so buttons that
// stayed "pending" after a successful sign-in or sign-out came back disabled.
test("signing out and in again leaves every button usable", async ({
  page,
}) => {
  const account = newAccount();
  await signUp(page, account);
  await expect(page).toHaveURL("/portal");
  await signOut(page);
  await expect(page).toHaveURL("/sign-in");

  await submitSignInForm(page, account);
  await expect(page).toHaveURL("/portal");
  await signOut(page);
  await expect(page).toHaveURL("/sign-in");

  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeEnabled();
  await submitSignInForm(page, account);
  await expect(page).toHaveURL("/portal");
});

test("a forgotten password gets a reset link by email", async ({ page }) => {
  const account = newAccount();
  await signUp(page, account);
  await expect(page).toHaveURL("/portal");
  await signOut(page);
  await expect(page).toHaveURL("/sign-in");

  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL("/reset-password");
  // The sign-in form also has an "Email" field and can still be mounted.
  await expect(
    page.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
  await page.getByLabel("Email").fill(account.email);
  await page.getByRole("button", { name: "Send reset link" }).click();

  await expect(page.getByRole("status")).toContainText(
    "If an account exists for that email, we've emailed a link",
  );
  await expect
    .poll(async () => (await findPasswordResetEmails(account.email)).length)
    .toBe(1);
});

// The same message for an unknown email, so the form can't be used to find
// out who has an account.
test("a reset for an unknown email looks the same", async ({ page }) => {
  const { email } = newAccount();
  await page.goto("/reset-password");

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();

  await expect(page.getByRole("status")).toContainText(
    "If an account exists for that email, we've emailed a link",
  );
  expect(await findPasswordResetEmails(email)).toHaveLength(0);
});
