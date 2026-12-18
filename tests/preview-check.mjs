import assert from "node:assert/strict";
import { once } from "node:events";
import mongoose from "mongoose";
Object.assign(process.env, {
  NODE_ENV: "production",
  ORIGIN: "https://preview.example",
  PORT: "3481",
  PREVIEW_KEY: crypto.randomUUID(),
  LOCAL_PREVIEW: "1",
  JWT_SECRET: crypto.randomUUID(),
});
const { server, hub } = await import("../apps/api/index.ts");
if (!server.listening) await once(server, "listening");
try {
  const base = "http://127.0.0.1:3481";
  assert.equal((await fetch(base + "/api/v1/state")).status, 403);
  const unlock = async (code) =>
    fetch(base + "/unlock", {
      method: "POST",
      headers: { origin: process.env.ORIGIN },
      redirect: "manual",
      body: new URLSearchParams({ code }),
    });
  assert.equal((await unlock("invalid")).status, 403);
  const accepted = await unlock(process.env.PREVIEW_KEY);
  assert.equal(accepted.status, 303);
  const cookie = accepted.headers.get("set-cookie");
  assert.match(cookie, /Secure/);
  assert.match(cookie, /HttpOnly/);
  const headers = { cookie: cookie.split(";")[0] };
  assert.equal((await fetch(base + "/api/v1/state", { headers })).status, 200);
  assert.equal((await fetch(base + "/", { headers })).status, 200);
  console.log(
    "Access gate and app state passed",
    mongoose.connection.name,
    await mongoose.connection.db.command({ ping: 1 }),
  );
} finally {
  hub.close();
  server.close();
  await mongoose.disconnect();
}
