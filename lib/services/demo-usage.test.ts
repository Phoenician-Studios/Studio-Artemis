import { describe, expect, it } from "vitest";
import { billableMinutes } from "@/lib/services/demo-usage";
import type { ReceptionistCall } from "@/lib/types/models";

const callId = "c".repeat(43);

describe("billableMinutes", () => {
  const call = (
    overrides: Partial<ReceptionistCall> = {},
  ): ReceptionistCall => ({
    id: callId,
    channel: "chat",
    grantId: "grant-1",
    transcript: [],
    turnCount: 0,
    status: "active",
    startedAt: new Date("2026-11-18T10:00:00.000Z"),
    ...overrides,
  });

  it("counts from the start of the call to now", () => {
    expect(billableMinutes(new Date("2026-11-18T10:01:30.000Z"))(call())).toBe(
      1.5,
    );
  });

  it("stops counting when the call ended", () => {
    expect(
      billableMinutes(new Date("2026-11-18T10:04:00.000Z"))(
        call({ endedAt: new Date("2026-11-18T10:02:00.000Z") }),
      ),
    ).toBe(2);
  });

  it("never counts more than the longest call", () => {
    expect(billableMinutes(new Date("2026-11-18T11:00:00.000Z"))(call())).toBe(
      5,
    );
  });

  it("never counts a negative time", () => {
    expect(billableMinutes(new Date("2026-11-18T09:59:00.000Z"))(call())).toBe(
      0,
    );
  });
});
