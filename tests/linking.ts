import { test } from "node:test";
import assert from "node:assert/strict";
import { pendingGoogle, linkGoogle } from "../apps/web/linkGoogle";
import type { Auth, OAuthCredential } from "@firebase/auth";
test("only link after password verification and preserve Firebase UID", async () => {
  const auth = {} as Auth,
    email = "player@example.org",
    user = { email, uid: "original" },
    pending = { email, credential: {} as OAuthCredential };
  let linked = false;
  const deps = {
    login: async () => ({ user }),
    link: async () => {
      linked = true;
      return { user };
    },
    logout: async () => {},
  };
  await assert.rejects(
    linkGoogle(auth, pending, "bad", {
      ...deps,
      login: async () => {
        throw Error("invalid");
      },
    } as any),
  );
  assert.equal(linked, false);
  await assert.rejects(
    linkGoogle(
      auth,
      { ...pending, email: "another@example.org" },
      "pass",
      deps as any,
    ),
  );
  assert.equal(linked, false);
  const result = await linkGoogle(auth, pending, "pass", deps as any);
  assert.equal(result.uid, "original");
  assert.equal(linked, true);
  assert.equal(pendingGoogle({ code: "auth/popup-closed-by-user" }), null);
});
