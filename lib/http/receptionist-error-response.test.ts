// @vitest-environment node
import { APIConnectionError } from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { receptionistErrorResponse } from "@/lib/http/receptionist-error-response";
import {
  CallBusyError,
  CallNotActiveError,
} from "@/lib/services/receptionist-errors";

describe("receptionistErrorResponse", () => {
  it("answers 409 for a call that can't take a turn right now", () => {
    expect(receptionistErrorResponse(new CallBusyError()).status).toBe(409);
    expect(receptionistErrorResponse(new CallNotActiveError()).status).toBe(
      409,
    );
  });

  it("answers 502 when the model can't be reached", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = receptionistErrorResponse(
      new APIConnectionError({ message: "Connection error." }),
    );

    expect(response.status).toBe(502);
  });

  it("rethrows anything unexpected", () => {
    const bug = new TypeError("undefined is not a function");

    expect(() => receptionistErrorResponse(bug)).toThrow(bug);
  });
});
