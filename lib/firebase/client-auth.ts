import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  inMemoryPersistence,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { getClientAuth } from "@/lib/firebase/client";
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

// The refresh puts the new display name into the token's `name` claim.
export const getNewAccountIdToken = async ({
  name,
  email,
  password,
}: SignUpInput): Promise<string> => {
  const auth = await getEphemeralAuth();
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name });
  return handOverIdToken(auth, user, { forceRefresh: true });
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
