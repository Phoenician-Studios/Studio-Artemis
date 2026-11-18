import { describe, expect, it, vi } from "vitest";
import { createAdminCallService } from "@/lib/services/admin-call-service";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import { buildDemoGrant } from "@/tests/support/demo-access-fixtures";
import { buildReceptionistCall } from "@/tests/support/receptionist-fixtures";

const setup = () => {
  const call = buildReceptionistCall();
  const grant = buildDemoGrant();
  const calls = {
    listRecent: vi.fn().mockResolvedValue([call]),
    findById: vi.fn(async (id: string) => (id === call.id ? call : undefined)),
  };
  const grants = {
    findById: vi.fn(async (id: string) =>
      id === grant.id ? grant : undefined,
    ),
  };
  return {
    call,
    grant,
    grants,
    service: createAdminCallService({ calls, grants }),
  };
};

describe("admin call service", () => {
  it("lists recent calls", async () => {
    const { call, service } = setup();

    expect(await service.listCalls()).toEqual([call]);
  });

  it("finds one call", async () => {
    const { call, service } = setup();

    expect(await service.getCall(call.id)).toEqual(call);
  });

  it("fails for an unknown call", async () => {
    const { service } = setup();

    await expect(service.getCall("missing")).rejects.toThrow(CallNotFoundError);
  });

  it("finds the grant a gated call ran under", async () => {
    const { grant, service } = setup();

    expect(
      await service.getCallGrant(
        buildReceptionistCall({ channel: "chat", grantId: grant.id }),
      ),
    ).toEqual(grant);
  });

  it("looks up no grant for a public call", async () => {
    const { grants, service } = setup();

    expect(await service.getCallGrant(buildReceptionistCall())).toBeUndefined();
    expect(grants.findById).not.toHaveBeenCalled();
  });
});
