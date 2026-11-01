import {
  getGoogleIdToken,
  getNewAccountIdToken,
  getPasswordIdToken,
} from "@/lib/firebase/client-auth";
import { apiRoutes } from "@/lib/routes";
import type { SignInInput, SignUpInput } from "@/lib/validation/auth";

export class SessionRequestError extends Error {
  override name = "SessionRequestError";

  constructor(readonly status: number) {
    super(`The session request failed with status ${status}.`);
  }
}

const assertOk = (response: Response) => {
  if (!response.ok) {
    throw new SessionRequestError(response.status);
  }
};

const startSession = async (idToken: string): Promise<void> => {
  const response = await fetch(apiRoutes.session, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  assertOk(response);
};

export const signInWithPassword = async (input: SignInInput) =>
  startSession(await getPasswordIdToken(input));

export const signUpWithPassword = async (input: SignUpInput) =>
  startSession(await getNewAccountIdToken(input));

export const signInWithGoogle = async () =>
  startSession(await getGoogleIdToken());

export const endSession = async (): Promise<void> => {
  const response = await fetch(apiRoutes.session, { method: "DELETE" });
  assertOk(response);
};
