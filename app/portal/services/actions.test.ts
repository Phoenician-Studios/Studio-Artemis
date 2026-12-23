// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cancelService, undoCancellation } from "./actions";
import {
  CancellationNotReversibleError,
  ServiceChangedError,
} from "@/lib/stripe/errors";

const billing = vi.hoisted(() => ({
  cancelPlan: vi.fn(),
  undoCancellation: vi.fn(),
}));

vi.mock("@/lib/auth/current-user", () => ({
  requireUser: async () => ({ uid: "client-uid" }),
}));
vi.mock("@/lib/services/billing-service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/billing-service")>()),
  getBillingService: () => billing,
}));

const { CancellationChoiceError, PlanEndedError, PlanNotFoundError } =
  await import("@/lib/services/billing-service");

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("cancelService", () => {
  it("cancels the client's own service the way they chose", async () => {
    expect(await cancelService("sub_1", "keep_hosting")).toEqual({
      status: "success",
    });
    expect(billing.cancelPlan).toHaveBeenCalledWith({
      uid: "client-uid",
      subscriptionId: "sub_1",
      choice: "keep_hosting",
    });
  });

  it.each([
    ["a/b", "end"],
    ["sub_1", "refund_me"],
  ])("rejects malformed input (%s, %s)", async (id, choice) => {
    expect((await cancelService(id, choice)).status).toBe("error");
    expect(billing.cancelPlan).not.toHaveBeenCalled();
  });

  it.each([
    [new PlanNotFoundError("sub_1"), /no longer exists/],
    [new PlanEndedError("sub_1"), /already ended/],
    [new CancellationChoiceError("sub_1", "end"), /Choose one/],
    [new ServiceChangedError("sub_1"), /Refresh the page/],
    [new Error("Stripe is down"), /nothing changed/],
  ])("explains %s to the client", async (error, message) => {
    billing.cancelPlan.mockRejectedValue(error);

    expect(await cancelService("sub_1", "end")).toEqual({
      status: "error",
      message: expect.stringMatching(message),
    });
  });
});

describe("undoCancellation", () => {
  it("keeps the client's own service", async () => {
    expect(await undoCancellation("sub_1")).toEqual({ status: "success" });
    expect(billing.undoCancellation).toHaveBeenCalledWith({
      uid: "client-uid",
      subscriptionId: "sub_1",
    });
  });

  it("points to the studio when it can't be undone", async () => {
    billing.undoCancellation.mockRejectedValue(
      new CancellationNotReversibleError("sub_1"),
    );

    expect(await undoCancellation("sub_1")).toEqual({
      status: "error",
      message: expect.stringMatching(/Email us/),
    });
  });

  it("rejects a malformed id", async () => {
    expect((await undoCancellation("a/b")).status).toBe("error");
    expect(billing.undoCancellation).not.toHaveBeenCalled();
  });
});
