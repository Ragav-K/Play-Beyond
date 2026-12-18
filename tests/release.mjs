import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { io } from "socket.io-client";
import mongoose from "mongoose";

Object.assign(process.env, {
  NODE_ENV: "production",
  PORT: "3486",
  HOST: "127.0.0.1",
  ORIGIN: "https://play.example.org",
  JWT_SECRET: randomBytes(48).toString("hex"),
});
delete process.env.PREVIEW_KEY;
delete process.env.LOCAL_PREVIEW;
const { server, hub } = await import("../apps/api/index.ts");
if (!server.listening) await once(server, "listening");
const base = "http://127.0.0.1:3486";
try {
  const res = await fetch(base);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /id="root"/);
  assert.doesNotMatch(html, /Friends preview/);
  for (const path of [
    "/healthz",
    "/api/v1/state",
    "/manifest.webmanifest",
    ...Array.from(
      html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g),
      (m) => m[1],
    ),
  ]) {
    assert.equal((await fetch(base + path)).status, 200, path);
  }
  for (const path of ["/.env", "/.data", "/apps/api/store.ts"])
    assert.equal((await fetch(base + path)).status, 404);
  const post = (origin) =>
    fetch(base + "/api/v1/social", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: "{}",
    });
  assert.equal((await post("https://other.example")).status, 403);
  assert.equal((await post(process.env.ORIGIN)).status, 401);
  const socket = io(base, {
    transports: ["websocket"],
    extraHeaders: { origin: process.env.ORIGIN },
    reconnection: false,
    timeout: 5000,
  });
  try {
    assert.equal(
      await new Promise((resolve) =>
        socket.once("connect_error", (err) => resolve(err.message)),
      ),
      "Login required",
    );
  } finally {
    socket.disconnect();
  }
  console.log(
    "Production checks passed: direct landing, assets, database health, private files, origin checks, protected API and sockets",
  );
} finally {
  hub.close();
  server.close();
  await mongoose.disconnect();
}
