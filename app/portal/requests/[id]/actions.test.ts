// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AgreementAlreadySignedError,
  AgreementChangedError,
  AgreementNotFoundError,
  AgreementNotReadyError,
} from "@/lib/services/agreement-errors";
import { aSignature } from "@/tests/support/agreement-fixtures";
import { signAgreement } from "./actions";

const sign = vi.hoisted(() => vi.fn());
const agreementSigned = vi.hoisted(() => vi.fn());
const signing = vi.hoisted(() => ({ isOpen: true }));
const requireUser = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ refresh }));
vi.mock("next/server", () => ({ after: (task: () => void) => task() }));
vi.mock("@/lib/auth/current-user", () => ({ requireUser }));
vi.mock("@/lib/agreements/is-signing-open", () => ({
  isSigningOpen: async () => signing.isOpen,
}));
vi.mock("@/lib/services/agreement-service", () => ({
  getAgreementService: () => ({ sign }),
}));
vi.mock("@/lib/services/notification-service", () => ({
  getNotificationService: () => ({ agreementSigned }),
}));

const input = {
  name: "Grace Hopper",
  agreed: true,
  version: "a".repeat(64),
};

beforeEach(() => {
  vi.clearAllMocks();
  signing.isOpen = true;
  requireUser.mockResolvedValue({
    uid: "grace-uid",
    email: "grace@example.com",
  });
  sign.mockResolvedValue(aSignature());
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("signAgreement", () => {
  it("signs as the signed-in client and sends both sides a copy", async () => {
    expect(await signAgreement("request-1", input)).toEqual({
      status: "success",
    });

    expect(requireUser).toHaveBeenCalledWith("/portal/requests/request-1");
    expect(sign).toHaveBeenCalledWith("request-1", {
      uid: "grace-uid",
      email: "grace@example.com",
      name: "Grace Hopper",
      version: input.version,
    });
    expect(agreementSigned).toHaveBeenCalledWith(
      { id: "request-1" },
      aSignature(),
    );
    expect(refresh).toHaveBeenCalled();
  });

  it.each([
    ["an unticked box", { ...input, agreed: false }],
    ["no name", { ...input, name: " " }],
  ])("refuses %s", async (_case, values) => {
    expect((await signAgreement("request-1", values)).status).toBe("error");
    expect(sign).not.toHaveBeenCalled();
  });

  it("refuses while signing is switched off", async () => {
    signing.isOpen = false;

    expect((await signAgreement("request-1", input)).status).toBe("error");
    expect(sign).not.toHaveBeenCalled();
  });

  it.each([
    [new AgreementNotFoundError("request-1"), /no longer exists/],
    [new AgreementNotReadyError("request-1"), /confirming your final price/],
    [new AgreementChangedError("request-1"), /was updated/],
    [new AgreementAlreadySignedError("request-1"), /already signed/],
    [new Error("down"), /couldn't save/],
  ])("explains %s", async (error, message) => {
    sign.mockRejectedValue(error);

    expect(await signAgreement("request-1", input)).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
    expect(agreementSigned).not.toHaveBeenCalled();
  });
});
