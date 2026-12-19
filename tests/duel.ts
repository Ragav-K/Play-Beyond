import { matchOutfit } from "../packages/shared/outfit";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import { drone } from "../packages/shared/laser";
test(
  "private laser duels, two clients, both modes, countdown to saved results",
  { timeout: 45000 },
  async (t) => {
    const origin = "http://127.0.0.1:3483";
    Object.assign(process.env, {
      NODE_ENV: "test",
      TEST_MODE: "1",
      PORT: "3483",
      ORIGIN: origin,
    });
    const { server, hub } = await import("../apps/api/index");
    if (!server.listening) await once(server, "listening");
    t.after(() => {
      hub.close();
      server.close();
    });
    async function join(name: string) {
      const res = await fetch(origin + "/api/v1/auth/signup", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({
          name,
          email: name + "@example.org",
          password: "example-password",
          adult: true,
        }),
      });
      const cookie = res.headers.get("set-cookie")!.split(";")[0];
      const socket = io(origin, { extraHeaders: { cookie, origin } });
      let room: any;
      socket.on("room", (x) => (room = x));
      t.after(() => {
        socket.disconnect();
      });
      await new Promise<void>((resolve) => socket.once("connect", resolve));
      return {
        get room() {
          return room;
        },
        send: (op: string, arg: unknown = null) =>
          socket.timeout(4000).emitWithAck("action", op, arg),
      };
    }
    const a = await join("Violet"),
      b = await join("Echo");
    for (const laser of ["camera", "arena"]) {
      const s = {
        laser,
        game: "camera-laser-tag",
        target: 1,
        limit: 2,
        minutes: 1,
        range: 20,
        radius: 100,
        head: 5,
        lat: 0,
        lng: 0,
        name: "Test duel",
        public: false,
      };
      assert.ok(await a.send("create", { ...s, public: true }));
      assert.equal(await a.send("create", s), undefined);
      assert.equal(await b.send("join", a.room.code), undefined);
      assert.ok(await b.send("kit", { color: 0, weapon: 1 }));
      assert.equal(await a.send("kit", { color: 3, weapon: 1 }), undefined);
      await a.send("ready", true);
      await b.send("ready", true);
      assert.equal(await a.send("start"), undefined);
      assert.ok(await a.send("play", { op: "fire", color: 1, version: 0 }));
      await new Promise((resolve) => setTimeout(resolve, 5200));
      for (let version = 0; version < 2; version++) {
        const at = Date.now();
        assert.equal(
          await a.send("play", {
            op: "fire",
            version,
            ...(laser === "camera"
              ? { color: 1 }
              : { at, ...drone(1, at - a.room.start) }),
          }),
          undefined,
        );
        await new Promise((resolve) => setTimeout(resolve, 950));
        assert.equal(b.room.round.laser.players[1].hp, version ? 0 : 50);
      }
      assert.match(b.room.result, /Violet win/);
      assert.equal(a.room.round.laser.players[0].score, 1);
      await a.send("leave");
      await b.send("leave");
    }
    const { data } = await import("../apps/api/store");
    assert.equal(data.matches, 2);
    assert.equal(data.users[0].results?.length, 2);
    assert.equal(data.users[0].xp, 0);
    const c = await join("Cedar");
    const group = {
      laser: "camera",
      game: "camera-laser-tag",
      target: 3,
      limit: 3,
      minutes: 1,
      range: 20,
      radius: 100,
      head: 5,
      lat: 0,
      lng: 0,
      name: "Group",
      public: false,
    };
    assert.equal(await a.send("create", group), undefined);
    assert.equal(await b.send("join", a.room.code), undefined);
    await a.send("ready", true);
    assert.equal(await c.send("join", a.room.code), undefined);
    assert.ok(await a.send("ready", true));
    const outfits = [
      [180, 35, 110, 5],
      [35, 180, 110, 5],
      [35, 35, 110, 5],
    ].map((x) => [...x, ...x, ...x]);
    assert.ok(await b.send("outfit", [1, 2]));
    assert.equal(await a.send("outfit", outfits[0]), undefined);
    assert.ok(await b.send("outfit", outfits[0]));
    assert.equal(await b.send("outfit", outfits[1]), undefined);
    assert.equal(await c.send("outfit", outfits[2]), undefined);
    for (const client of [a, b, c])
      assert.equal(await client.send("ready", true), undefined);
    assert.equal(await a.send("start"), undefined);
    await new Promise((resolve) => setTimeout(resolve, 5200));
    assert.ok(await a.send("outfit", outfits[2]));
    const color = matchOutfit(outfits[2], a.room.players, "Violet");
    assert.equal(color, 2);
    assert.equal(
      await a.send("play", { op: "fire", version: 0, color }),
      undefined,
    );
    await new Promise((resolve) => setTimeout(resolve, 250));
    for (const client of [a, b, c])
      assert.deepEqual(
        client.room.round.laser.players.map((x: any) => x.hp),
        [100, 100, 75],
      );
    await a.send("leave");
  },
);
