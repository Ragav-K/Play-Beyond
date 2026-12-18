import React, { useState } from "react";
import { initializeApp, getApps, type FirebaseOptions } from "@firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  browserPopupRedirectResolver,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
} from "@firebase/auth";
import { linkGoogle, pendingGoogle, type PendingGoogle } from "./linkGoogle";
import { call } from "./client";
export default function FirebaseLogin({
  config,
  page,
  done,
}: {
  config: FirebaseOptions;
  page: string;
  done: () => void;
}) {
  const auth = getApps().length
    ? getAuth()
    : initializeAuth(initializeApp(config), {
        persistence: inMemoryPersistence,
        popupRedirectResolver: browserPopupRedirectResolver,
      });
  const [pending, setPending] = useState<PendingGoogle | null>(null);
  const [profile, setProfile] = useState(false),
    [busy, setBusy] = useState(false),
    [message, say] = useState("");
  const signup = page === "signup",
    forgot = page === "forgot";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    return authenticate(e.currentTarget, false);
  }
  async function authenticate(form: HTMLFormElement, google: boolean) {
    const f = new FormData(form),
      email = String(f.get("email")),
      password = String(f.get("password"));
    setBusy(true);
    say("");
    try {
      if (forgot) {
        await sendPasswordResetEmail(auth, email);
        say("Check your inbox for a reset link.");
        return;
      }
      const user = pending
        ? await linkGoogle(auth, pending, password)
        : profile
          ? auth.currentUser
          : (
              await (google
                ? signInWithPopup(auth, new GoogleAuthProvider())
                : signup
                  ? createUserWithEmailAndPassword(auth, email, password)
                  : signInWithEmailAndPassword(auth, email, password))
            ).user;
      if (!user) throw Error("Sign in again");
      if (signup && !profile && !google && !pending && !user.emailVerified) {
        try {
          await sendEmailVerification(user);
          say(
            "Check your inbox to verify your email before switching to Google.",
          );
        } catch {
          say(
            "Verification email could not be sent. You can still finish your profile.",
          );
        }
      }
      setPending(null);
      const result = await call("auth/firebase", {
        idToken: await user.getIdToken(true),
        name: f.get("name"),
        adult: f.get("adult"),
      });
      setProfile(!!result.profileRequired);
      if (!result.profileRequired) {
        await signOut(auth);
        done();
      }
    } catch (err) {
      const conflict = pendingGoogle(err);
      if (conflict) {
        setPending(conflict);
        form.reset();
        say(
          "Enter your existing Play Beyond password once to connect Google to this player.",
        );
        return;
      }
      if (pending) {
        say(
          "Could not connect Google. Check your password or restart sign-in.",
        );
        return;
      }
      say(err instanceof Error ? err.message : "Please try again");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <h2>
        {pending
          ? "Connect Google"
          : profile
            ? "Choose your player name"
            : forgot
              ? "Reset password"
              : signup
                ? "Sign Up"
                : "Login"}
      </h2>
      {!profile && !forgot && !pending && (
        <>
          <button
            disabled={busy}
            className="alt google-login"
            type="button"
            onClick={(e) => authenticate(e.currentTarget.form!, true)}
          >
            Continue with Google
          </button>
          <div className="auth-divider">or use email</div>
        </>
      )}
      {!profile && (
        <>
          <label>
            Email
            <input
              key={pending?.email || "email"}
              type="email"
              autoComplete="email"
              required
              name="email"
              readOnly={!!pending}
              defaultValue={pending?.email}
            />
          </label>
          {!forgot && (
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete={
                  signup && !pending ? "new-password" : "current-password"
                }
                minLength={signup && !pending ? 10 : 1}
                required
              />
            </label>
          )}
        </>
      )}
      {profile && (
        <>
          <label>
            Player name
            <input name="name" required pattern="[A-Za-z0-9_]{3,18}" />
          </label>
          <label>
            <input name="adult" type="checkbox" required /> I am 18+ and accept
            the <a href="#safety">safety and privacy terms</a>
          </label>
        </>
      )}
      <button disabled={busy} type="submit">
        {busy
          ? "Please wait…"
          : pending
            ? "Connect and log in"
            : profile
              ? "Save profile"
              : forgot
                ? "Send link"
                : signup
                  ? "Sign Up"
                  : "Login"}
      </button>
      {pending && (
        <button
          type="button"
          className="alt"
          onClick={() => {
            setPending(null);
            say("");
          }}
        >
          Restart sign-in
        </button>
      )}
      <p role="status">{message}</p>
      <div className="auth-links">
        {signup || forgot || profile ? (
          <a href="#login">Back to login</a>
        ) : (
          <a href="#signup">Create account</a>
        )}
        {!forgot && (!signup || pending) && !profile && (
          <a href="#forgot">Forgot password?</a>
        )}
      </div>
    </form>
  );
}
