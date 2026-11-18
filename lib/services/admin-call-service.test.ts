import { describe, expect, it, vi } from "vitest";
import { createAdminCallService } from "@/lib/services/admin-call-service";
import { CallNotFoundError } from "@/lib/services/receptionist-errors";
import { buildReceptionistCall } from "@/tests/support/receptionist-fixtures";

const setup = () => {
  const call = buildReceptionistCall();
  const calls = {
    listRecent: vi.fn().mockResolvedValue([call]),
    findById: vi.fn(async (id: string) => (id === call.id ? call : undefined)),
  };
  return { call, calls, service: createAdminCallService({ calls }) };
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
});
