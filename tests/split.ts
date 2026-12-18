import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
test("Firebase Hosting origin, session, socket and logout", async (t) => {
  const origin = "https://play-beyond-7c490e.web.app",
    base = "http://127.0.0.1:3479",
    secret = randomBytes(48).toString("hex");
  Object.assign(process.env, {
    TEST_MODE: "1",
    NODE_ENV: "test",
    PORT: "3479",
    WEB_ORIGIN: origin,
    JWT_SECRET: secret,
    FIREBASE_PROJECT_ID: "play-beyond-7c490e",
  });
  const { server, hub } = await import("../apps/api/index");
  t.after(() => {
    hub.close();
    server.close();
  });
  if (!server.listening) await once(server, "listening");
  const { data } = await import("../apps/api/store");
  data.users.push({
    id: "id1",
    name: "Test",
    email: "test@example.org",
    hash: "",
    version: 1,
    xp: 0,
    wins: 0,
    history: [],
    friends: [],
    blocked: [],
    requests: [],
    notes: [],
    private: true,
  });
  const token = jwt.sign({ sub: "Test", uid: "id1", v: 1 }, secret, {
    expiresIn: "2h",
  });
  const headers = {
    origin,
    authorization: "Bearer " + token,
    "content-type": "application/json",
  };
  const state = base + "/api/v1/state";
  const pre = await fetch(state, { method: "OPTIONS", headers: { origin } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), origin);
  assert.equal(
    (
      await fetch(state, {
        headers: { ...headers, origin: "https://other.example" },
      })
    ).status,
    403,
  );
  assert.equal(
    (await (await fetch(state, { headers })).json()).user.name,
    "Test",
  );
  const client = io(base, {
    auth: { token },
    extraHeaders: { origin },
    reconnection: false,
  });
  t.after(() => {
    client.disconnect();
  });
  const waitFor = (event: "connect" | "disconnect") =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error(event + " timeout")), 5000);
      client.once(event, () => {
        clearTimeout(timer);
        resolve();
      });
    });
  await waitFor("connect");
  const closed = waitFor("disconnect");
  assert.equal(
    (
      await fetch(base + "/api/v1/auth/logout", {
        method: "POST",
        headers,
        body: "{}",
      })
    ).status,
    200,
  );
  assert.ok(!(await (await fetch(state, { headers })).json()).user);
  await closed;
});
