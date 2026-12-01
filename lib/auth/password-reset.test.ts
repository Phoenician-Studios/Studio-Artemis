import { beforeEach, describe, expect, it, vi } from "vitest";

const clientAuth = vi.hoisted(() => ({
  sendPasswordReset: vi.fn<(email: string) => Promise<void>>(
    async () => undefined,
  ),
}));

vi.mock("@/lib/firebase/client-auth", () => clientAuth);

const { requestPasswordReset } = await import("@/lib/auth/password-reset");

const firebaseError = (code: string) =>
  Object.assign(new Error(code), { code });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("requestPasswordReset", () => {
  it("emails a reset link to the address given", async () => {
    await requestPasswordReset({ email: "ada@example.com" });

    expect(clientAuth.sendPasswordReset).toHaveBeenCalledWith(
      "ada@example.com",
    );
  });

  // Reporting an unknown email would tell anyone which addresses have accounts.
  it("treats an email with no account as sent", async () => {
    clientAuth.sendPasswordReset.mockRejectedValueOnce(
      firebaseError("auth/user-not-found"),
    );

    await expect(
      requestPasswordReset({ email: "nobody@example.com" }),
    ).resolves.toBeUndefined();
  });

  it("passes on other failures", async () => {
    const tooMany = firebaseError("auth/too-many-requests");
    clientAuth.sendPasswordReset.mockRejectedValueOnce(tooMany);

    await expect(
      requestPasswordReset({ email: "ada@example.com" }),
    ).rejects.toBe(tooMany);
  });
});
