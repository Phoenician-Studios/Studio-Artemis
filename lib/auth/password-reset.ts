import { firebaseErrorCode } from "@/lib/auth/firebase-error-code";
import { sendPasswordReset } from "@/lib/firebase/client-auth";
import type { PasswordResetInput } from "@/lib/validation/auth";

// Projects without email enumeration protection (and the emulator) report
// unknown emails. Treating those as sent keeps the page from revealing which
// addresses have accounts.
const isUnknownAccount = (error: unknown) =>
  firebaseErrorCode(error) === "auth/user-not-found";

export const requestPasswordReset = async ({
  email,
}: PasswordResetInput): Promise<void> => {
  try {
    await sendPasswordReset(email);
  } catch (error) {
    if (!isUnknownAccount(error)) throw error;
  }
};
