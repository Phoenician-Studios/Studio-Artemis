import "server-only";
import { callLimits } from "@/lib/services/receptionist-service";
import type { ReceptionistCall } from "@/lib/types/models";

const minuteMs = 60 * 1000;

// A gated call (chat or phone) costs the wall-clock time from its start to
// `until`, or to its end if sooner, never more than the longest call allowed.
export const billableMinutes =
  (until: Date) =>
  (call: ReceptionistCall): number => {
    const stoppedAt = Math.min(
      until.getTime(),
      call.endedAt?.getTime() ?? Number.POSITIVE_INFINITY,
    );
    const elapsed = stoppedAt - call.startedAt.getTime();
    return Math.min(Math.max(elapsed, 0), callLimits.maxDurationMs) / minuteMs;
  };
