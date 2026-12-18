import assert from "node:assert/strict";
import fs from "node:fs";
import { join } from "node:path";
import { io } from "socket.io-client";
const origin = process.argv[2];
if (!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin) ||
    origin !== fs.readFileSync(join(process.env.LOCALAPPDATA, "PlayBeyond", "preview-origin.txt"), "utf8"))
  throw Error("Wrong preview");
const code = fs.readFileSync(
  join(process.env.LOCALAPPDATA, "PlayBeyond", "access.txt"),
  "utf8",
);
const unlock = (code) =>
  fetch(origin + "/unlock", {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({ code }),
    redirect: "manual",
  });
assert.equal((await fetch(origin + "/api/v1/state")).status, 403);
assert.equal((await unlock("incorrect")).status, 403);
const accepted = await unlock(code);
assert.equal(accepted.status, 303);
const cookie = accepted.headers.get("set-cookie").split(";")[0];
const headers = { cookie, origin };
const state = await (await fetch(origin + "/api/v1/state", { headers })).json();
assert.equal(state.firebase.projectId, "play-beyond-7c490e");
console.log("HTTPS gate, code and app configuration passed");
const socket = io(origin, {
  transports: ["websocket"],
  extraHeaders: headers,
  reconnection: false,
  timeout: 12000,
});
try {
  const msg = await new Promise((resolve) =>
    socket.once("connect_error", (e) => resolve(e.message)),
  );
  assert.equal(msg, "Login required");
  console.log("WSS reached server and rejected anonymous socket");
} finally {
  socket.disconnect();
}
