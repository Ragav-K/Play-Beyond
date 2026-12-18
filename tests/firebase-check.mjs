import assert from "node:assert/strict";
import { once } from "node:events";
process.env.TEST_MODE = "1";
process.env.PORT = "3482";
process.env.ORIGIN = "http://localhost:3482";
const { server, hub } = await import("../apps/api/index.ts");
if (!server.listening) await once(server, "listening");
const origin = process.env.ORIGIN;
const post = async (url, data) =>
  fetch(url, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
async function google(action, body) {
  const r = await post(
    "https://identitytoolkit.googleapis.com/v1/accounts:" +
      action +
      "?key=" +
      process.env.FIREBASE_API_KEY,
    body,
  );
  const result = await r.json();
  if (!r.ok) throw Error(result.error.message);
  return result;
}
let created;
try {
  const creds = {
    email: crypto.randomUUID() + "@example.com",
    password: crypto.randomUUID(),
    returnSecureToken: true,
  };
  created = await google("signUp", creds);
  const login = await google("signInWithPassword", creds);
  const exchange = (body) => post(origin + "/api/v1/auth/firebase", body);
  assert.equal((await exchange({ idToken: "invalid" })).ok, false);
  const body = { idToken: login.idToken };
  assert.equal((await (await exchange(body)).json()).profileRequired, true);
  const r = await exchange({ ...body, name: "TestPlayer", adult: "on" });
  assert.ok(r.ok);
  const cookie = r.headers.get("set-cookie").split(";")[0];
  const state = await (
    await fetch(origin + "/api/v1/state", { headers: { cookie } })
  ).json();
  assert.equal(state.user.name, "TestPlayer");
  console.log("Firebase email sign-up, login, token and session passed");
} finally {
  hub.close();
  server.close();
  if (created) {
    await google("delete", { idToken: created.idToken });
    console.log("Temporary Firebase user removed");
  }
}
