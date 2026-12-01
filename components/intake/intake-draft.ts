import type { z } from "zod";
import { intakeDraftSchema } from "@/lib/validation/project-request";

export type IntakeDraft = z.infer<typeof intakeDraftSchema>;

const storageKey = "studio-artemis:intake-draft";

// Storage throws in some private modes and when site data is blocked. A draft
// is a convenience, so any failure just means "no draft".
const attempt = <Result>(action: () => Result): Result | undefined => {
  try {
    return action();
  } catch {
    return undefined;
  }
};

export const readIntakeDraft = (): IntakeDraft | undefined =>
  attempt(() => {
    const stored = sessionStorage.getItem(storageKey);
    if (stored === null) return undefined;
    const parsed = intakeDraftSchema.safeParse(JSON.parse(stored));
    return parsed.success ? parsed.data : undefined;
  });

export const saveIntakeDraft = (draft: IntakeDraft) => {
  attempt(() => sessionStorage.setItem(storageKey, JSON.stringify(draft)));
};

export const clearIntakeDraft = () => {
  attempt(() => sessionStorage.removeItem(storageKey));
};
