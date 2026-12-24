// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AgreementAlreadySignedError,
  AgreementChangedError,
  AgreementNotFoundError,
} from "@/lib/services/agreement-errors";
import {
  confirmAgreementPrices,
  linkRequestToAccount,
} from "./agreement-actions";

const { confirmPrices, linkToAccount, requireAdmin, refresh, errors } =
  vi.hoisted(() => ({
    confirmPrices: vi.fn(),
    linkToAccount: vi.fn(),
    requireAdmin: vi.fn(),
    refresh: vi.fn(),
    errors: {
      AccountNotFoundError: class extends Error {
        constructor(readonly email: string) {
          super(email);
        }
      },
      RequestNotLinkableError: class extends Error {},
    },
  }));

vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/lib/auth/current-user", () => ({ requireAdmin }));
vi.mock("@/lib/services/agreement-service", () => ({
  getAgreementService: () => ({ confirmPrices }),
}));
vi.mock("@/lib/services/auth-service", () => ({
  AccountNotFoundError: errors.AccountNotFoundError,
}));
vi.mock("@/lib/services/account-linking-service", () => ({
  RequestNotLinkableError: errors.RequestNotLinkableError,
  getAccountLinkingService: () => ({ linkToAccount }),
}));

const prices = { oneTime: [{ amount: "650" }], monthly: [{ amount: "9" }] };
const account = { email: "grace@example.com" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("admin agreement actions", () => {
  it("saves the final prices in cents", async () => {
    expect(await confirmAgreementPrices("request-1", prices)).toEqual({
      status: "success",
    });
    expect(confirmPrices).toHaveBeenCalledWith("request-1", {
      oneTime: [{ amount: 65_000 }],
      monthly: [{ amount: 900 }],
    });
    expect(refresh).toHaveBeenCalled();
  });

  it("links a request to the named account", async () => {
    expect(await linkRequestToAccount("request-1", account)).toEqual({
      status: "success",
    });
    expect(linkToAccount).toHaveBeenCalledWith(
      "request-1",
      "grace@example.com",
    );
  });

  it("does nothing for anyone but an admin", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;404"));

    await expect(confirmAgreementPrices("request-1", prices)).rejects.toThrow();
    await expect(linkRequestToAccount("request-1", account)).rejects.toThrow();
    expect(confirmPrices).not.toHaveBeenCalled();
    expect(linkToAccount).not.toHaveBeenCalled();
  });

  it.each([
    [new AgreementNotFoundError("request-1"), /no agreement/],
    [new AgreementAlreadySignedError("request-1"), /already signed/],
    [new AgreementChangedError("request-1"), /changed since/],
    [new Error("down"), /couldn't save/],
  ])("explains why a price wasn't saved: %s", async (error, message) => {
    confirmPrices.mockRejectedValue(error);

    expect(await confirmAgreementPrices("request-1", prices)).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });

  it.each([
    [
      new errors.AccountNotFoundError("grace@example.com"),
      /No account uses grace@example.com/,
    ],
    [new errors.RequestNotLinkableError(), /already belongs/],
    [new Error("down"), /couldn't link/],
  ])("explains why a request wasn't linked: %s", async (error, message) => {
    linkToAccount.mockRejectedValue(error);

    expect(await linkRequestToAccount("request-1", account)).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});
