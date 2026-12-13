import { expect, type Page } from "@playwright/test";
import { routes, signInHref } from "@/lib/routes";
import { verifyEmail } from "./emulators";

export type Account = { name: string; email: string; password: string };

export const testPassword = "correct horse battery";

// Unique per call, so tests can run in parallel against one emulator.
export const uniqueSuffix = () =>
  `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

export const newAccount = (name = "Ada Lovelace"): Account => ({
  name,
  email: `e2e-${uniqueSuffix()}@example.com`,
  password: testPassword,
});

export const submitSignUpForm = async (page: Page, account: Account) => {
  await page.getByLabel("Name").fill(account.name);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Create account" }).click();
};

export const submitSignInForm = async (
  page: Page,
  { email, password }: Pick<Account, "email" | "password">,
) => {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

const verifyEmailPathPattern = /^[^?]*\/verify-email/;

// New accounts wait on the verification page until the emailed link is used.
// The URL alone changes before the page renders, so this waits for the page
// itself, and after continuing for the client to have left it.
export const completeEmailVerification = async (
  page: Page,
  { email }: Pick<Account, "email">,
) => {
  await expect(page).toHaveURL(verifyEmailPathPattern);
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
  await verifyEmail(email);
  await page.getByRole("link", { name: "I've verified it, continue" }).click();
  await expect(page).not.toHaveURL(verifyEmailPathPattern);
};

export const signUp = async (page: Page, account: Account) => {
  await page.goto(routes.signUp);
  await submitSignUpForm(page, account);
  await completeEmailVerification(page, account);
};

export const signIn = async (
  page: Page,
  account: Pick<Account, "email" | "password">,
  returnTo?: string,
) => {
  await page.goto(signInHref(returnTo));
  await submitSignInForm(page, account);
};

// The dev server's floating Next.js badge sits over the sidebar's bottom
// corner, on top of Sign out. Production has no badge.
const hideDevIndicator = (page: Page) =>
  page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });

// On phones the account controls live in the sidebar drawer.
export const signOut = async (page: Page) => {
  await hideDevIndicator(page);
  const menuButton = page.getByRole("button", { name: "Menu" });
  if (await menuButton.isVisible()) await menuButton.click();
  await page.getByRole("button", { name: "Sign out" }).click();
};
