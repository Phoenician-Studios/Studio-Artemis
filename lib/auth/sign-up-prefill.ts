import { z } from "zod";

// Kept in the tab's own storage: in the link, the visitor's email would end
// up in browser history, analytics and server logs.
const storageKey = "sign-up-prefill";

const signUpPrefillSchema = z.object({ name: z.string(), email: z.string() });

export type SignUpPrefill = z.infer<typeof signUpPrefillSchema>;

/** Remembers who just wrote in, for the sign-up form. */
export const saveSignUpPrefill = ({ name, email }: SignUpPrefill) => {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ name, email }));
  } catch {
    // Storage can be blocked or full. The visitor types it again.
  }
};

/** Reads it once, so it never overwrites what someone typed since. */
export const takeSignUpPrefill = (): SignUpPrefill | undefined => {
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (!stored) return undefined;
    sessionStorage.removeItem(storageKey);
    return signUpPrefillSchema.safeParse(JSON.parse(stored)).data;
  } catch {
    return undefined;
  }
};
