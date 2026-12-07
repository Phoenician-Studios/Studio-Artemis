import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  inMemoryPersistence,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { absoluteUrl } from "@/lib/absolute-url";
import { getClientAuth } from "@/lib/firebase/client";
import { routes } from "@/lib/routes";
import type { SignInInput, SignUpInput } from "@/lib/validation/auth";

// The httpOnly session cookie is the only session. The SDK keeps nothing in
// browser storage and is signed out as soon as it has handed over a token.
const getEphemeralAuth = async (): Promise<Auth> => {
  const auth = getClientAuth();
  await setPersistence(auth, inMemoryPersistence);
  return auth;
};

const handOverIdToken = async (
  auth: Auth,
  user: User,
  { forceRefresh = false } = {},
): Promise<string> => {
  const idToken = await user.getIdToken(forceRefresh);
  await signOut(auth);
  return idToken;
};

export const getPasswordIdToken = async ({
  email,
  password,
}: SignInInput): Promise<string> => {
  const auth = await getEphemeralAuth();
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  return handOverIdToken(auth, user);
};

// Firebase's own page confirms the address, then links on to the portal.
const sendVerificationLink = (user: User) =>
  sendEmailVerification(user, { url: absoluteUrl(routes.portal) });

// The account exists by now, so a failed send must not fail sign-up: a retry
// would only say the email is taken. The verify page can send another link.
const trySendVerificationLink = async (user: User) => {
  try {
    await sendVerificationLink(user);
  } catch (error) {
    console.warn("The verification email could not be sent", error);
  }
};

// The refresh puts the new display name into the token's `name` claim.
export const getNewAccountIdToken = async ({
  name,
  email,
  password,
}: SignUpInput): Promise<string> => {
  const auth = await getEphemeralAuth();
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name });
  await trySendVerificationLink(user);
  return handOverIdToken(auth, user, { forceRefresh: true });
};

// Firebase sends links only to a signed-in user and the SDK keeps no session,
// so the password signs in for this one request.
export const sendVerificationEmail = async ({
  email,
  password,
}: SignInInput): Promise<void> => {
  const auth = await getEphemeralAuth();
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  try {
    await sendVerificationLink(user);
  } finally {
    await signOut(auth);
  }
};

export const getGoogleIdToken = async (): Promise<string> => {
  const auth = await getEphemeralAuth();
  const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
  return handOverIdToken(auth, user);
};

// Firebase emails a link to its own reset page, where the new password is set.
export const sendPasswordReset = async (email: string): Promise<void> => {
  const auth = await getEphemeralAuth();
  await sendPasswordResetEmail(auth, email);
};
