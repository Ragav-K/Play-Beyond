import React from "react";
export const backend = import.meta.env?.VITE_API_ORIGIN || "";
if (
  backend &&
  (!backend.startsWith("https://") || new URL(backend).origin !== backend)
)
  throw Error("Invalid API origin");
const key = "playBeyond.session." + backend;
export const sessionToken = () =>
  backend ? sessionStorage.getItem(key) : null;
export async function call(path: string, body?: unknown) {
  const token = sessionToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", "Bearer " + token);
  if (body) headers.set("Content-Type", "application/json");
  const r = await fetch(
    backend + "/api/v1/" + path,
    body
      ? {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }
      : { headers },
  );
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.error ||
        "Request failed. Please retry.",
    );
  const result = await r.json();
  if (backend && path === "auth/firebase" && result.sessionToken)
    sessionStorage.setItem(key, result.sessionToken);
  if (backend && path === "auth/logout") sessionStorage.removeItem(key);
  return result;
}
export function Auth({ page, done }: { page: string; done: () => void }) {
  const [busy, set] = React.useState(false);
  const [action, token] = page.split("/");
  const title =
    (
      {
        login: "Login",
        signup: "Sign Up",
        forgot: "Forgot password",
        reset: "Reset password",
      } as Record<string, string>
    )[action] || "Login";
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        set(true);
        try {
          await call("auth/" + action, {
            ...Object.fromEntries(new FormData(e.currentTarget)),
            token,
          });
          if (action === "forgot") alert("If registered, check your inbox.");
          else if (token) location.hash = "login";
          else done();
        } catch (e) {
          alert(e);
        } finally {
          set(false);
        }
      }}
    >
      <h2>{title}</h2>
      {action === "signup" && (
        <label>
          Player name
          <input name="name" pattern="[A-Za-z0-9_]{3,18}" required />
        </label>
      )}
      {!token && (
        <label>
          Email
          <input type="email" name="email" required />
        </label>
      )}
      {action !== "forgot" && (
        <label>
          Password · 10+ characters
          <input type="password" name="password" minLength={10} required />
        </label>
      )}
      {action === "signup" && (
        <label>
          <input type="checkbox" name="adult" required /> I am 18+ and accept
          the <a href="#safety">safety and privacy terms</a>
        </label>
      )}
      <button disabled={busy}>{busy ? "Please wait…" : title}</button>
      <p>
        <a href="#signup">Sign Up</a>　<a href="#login">Login</a>　
        <a href="#forgot">Forgot password?</a>
      </p>
    </form>
  );
}
