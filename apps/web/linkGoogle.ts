import {
  GoogleAuthProvider,
  linkWithCredential,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type OAuthCredential,
} from "@firebase/auth";
import type { FirebaseError } from "@firebase/app";

export type PendingGoogle = { email: string; credential: OAuthCredential };
export function pendingGoogle(error: unknown): PendingGoogle | null {
  const e = error as FirebaseError;
  if (e?.code !== "auth/account-exists-with-different-credential") return null;
  const email = e.customData?.email;
  const credential = GoogleAuthProvider.credentialFromError(e);
  return typeof email === "string" && email && credential
    ? { email, credential }
    : null;
}

export async function linkGoogle(
  auth: Auth,
  pending: PendingGoogle,
  password: string,
  sdk = {
    login: signInWithEmailAndPassword,
    link: linkWithCredential,
    logout: signOut,
  },
) {
  const { user } = await sdk.login(auth, pending.email, password);
  try {
    if (user.email?.toLowerCase() !== pending.email.toLowerCase())
      throw Error("Sign in with the original email address.");
    const result = await sdk.link(user, pending.credential);
    if (result.user.uid !== user.uid)
      throw Error("Could not confirm player identity.");
    return result.user;
  } catch (error) {
    await sdk.logout(auth);
    throw error;
  }
}
