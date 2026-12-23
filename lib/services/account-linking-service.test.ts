import { describe, expect, it, vi } from "vitest";
import {
  createAccountLinkingService,
  RequestNotLinkableError,
} from "@/lib/services/account-linking-service";
import { AccountNotFoundError } from "@/lib/services/auth-service";
import type { User } from "@/lib/types/models";
import { buildProjectRequest } from "@/tests/support/billing-fixtures";

const grace: User = {
  id: "grace-uid",
  email: "grace@example.com",
  displayName: "Grace Hopper",
  role: "client",
  stripeCustomerId: null,
  createdAt: new Date("2026-12-01T12:00:00.000Z"),
};

const setup = () => {
  const projectRequests = {
    listGuestRequestsByEmail: vi.fn(async () => [
      buildProjectRequest({ id: "a" }),
      buildProjectRequest({ id: "b" }),
    ]),
    assignToAccount: vi.fn(async () => true),
  };
  const users = {
    findByEmail: vi.fn(async (email: string) =>
      email === grace.email ? grace : undefined,
    ),
  };
  return {
    projectRequests,
    service: createAccountLinkingService({ projectRequests, users }),
  };
};

describe("account linking", () => {
  it("gives a verified client every request sent from their address", async () => {
    const { projectRequests, service } = setup();

    await service.linkOwnRequests({
      uid: "grace-uid",
      email: "Grace@Example.com",
      emailVerified: true,
    });

    expect(projectRequests.listGuestRequestsByEmail).toHaveBeenCalledWith(
      "grace@example.com",
    );
    expect(projectRequests.assignToAccount.mock.calls).toEqual([
      ["a", "grace-uid"],
      ["b", "grace-uid"],
    ]);
  });

  it.each([
    ["unverified", { email: "grace@example.com", emailVerified: false }],
    ["missing", { email: null, emailVerified: true }],
  ])("links nothing while the address is %s", async (_case, address) => {
    const { projectRequests, service } = setup();

    await service.linkOwnRequests({ uid: "mallory", ...address });

    expect(projectRequests.listGuestRequestsByEmail).not.toHaveBeenCalled();
    expect(projectRequests.assignToAccount).not.toHaveBeenCalled();
  });

  it("lets an admin link a request to another address's account", async () => {
    const { projectRequests, service } = setup();

    await service.linkToAccount("a", "grace@example.com");

    expect(projectRequests.assignToAccount).toHaveBeenCalledWith(
      "a",
      "grace-uid",
    );
  });

  it("says when no account uses the address", async () => {
    await expect(
      setup().service.linkToAccount("a", "nobody@example.com"),
    ).rejects.toBeInstanceOf(AccountNotFoundError);
  });

  it("refuses a request that already belongs to an account", async () => {
    const { projectRequests, service } = setup();
    projectRequests.assignToAccount.mockResolvedValue(false);

    await expect(
      service.linkToAccount("a", "grace@example.com"),
    ).rejects.toBeInstanceOf(RequestNotLinkableError);
  });
});
