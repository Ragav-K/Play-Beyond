import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
test("two independent sessions", async (t) => {
  process.env.PORT = "3467";
  process.env.TEST_MODE = "1";
  process.env.ORIGIN = "http://localhost:3467";
  process.env.NODE_ENV = "test";
  const { server, hub } = await import("../apps/api/index");
  if (!server.listening) await once(server, "listening");
  t.after(() => {
    hub.close();
    server.close();
  });
  const origin = "http://localhost:3467";
  const landing = await fetch(origin);
  if (landing.status === 200)
    assert.doesNotMatch(await landing.text(), /Friends preview/);
  assert.equal((await fetch(origin + "/healthz")).status, 200);
  assert.equal((await fetch(origin + "/api/v1/state")).status, 200);
  async function player(name: string) {
    const body = {
      name,
      password: "test-password",
      email: name + "@example.org",
      adult: true,
    };
    const r = await fetch(origin + "/api/v1/auth/signup", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, 200);
    const cookie = r.headers.get("set-cookie")!.split(";")[0];
    assert.equal(
      (
        await fetch(origin + "/api/v1/configure", {
          method: "POST",
          headers: { origin, cookie, "content-type": "application/json" },
          body: "{}",
        })
      ).status,
      403,
    );
    const state = await (
      await fetch(origin + "/api/v1/state", { headers: { cookie } })
    ).json();
    assert.equal(state.user.name, name);
    const socket = io(origin, { extraHeaders: { cookie, origin } });
    t.after(() => {
      socket.disconnect();
    });
    await new Promise<void>((resolve) =>
      socket.once("connect", () => resolve()),
    );
    return socket;
  }
  const a = await player("One"),
    b = await player("Two");
  const anonymous = io(origin, { forceNew: true, reconnection: false });
  await new Promise<void>((resolve) =>
    anonymous.once("connect_error", () => resolve()),
  );
  anonymous.disconnect();
  const login = (password: string) =>
    fetch(origin + "/api/v1/auth/login", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: "one@example.org", password }),
    });
  assert.equal((await login("bad-password")).status, 400);
  assert.equal((await login("test-password")).status, 200);
  const c = await player("Three");
  const first = new Promise<any>((resolve) =>
    a.on("room", (r) => {
      if (r) resolve(r);
    }),
  );
  assert.equal(
    await a.emitWithAck("action", "create", {
      lat: 10,
      lng: 20,
      name: "Test",
      minutes: 1,
      limit: 2,
      head: 5,
      radius: 150,
      range: 20,
      public: false,
    }),
    undefined,
  );
  const { code } = await first;
  assert.ok(await b.emitWithAck("action", "join", "BAD"));
  assert.equal(await b.emitWithAck("action", "join", code), undefined);
  assert.ok(await b.emitWithAck("action", "join", code));
  assert.ok(await c.emitWithAck("action", "join", code));
  assert.ok(await b.emitWithAck("action", "start", null));
  assert.ok(await a.emitWithAck("action", "start", null));
  for (const s of [a, b]) await s.emitWithAck("action", "ready", true);
  assert.equal(await a.emitWithAck("action", "start", null), undefined);
  const { rooms } = await import("../apps/api/rooms");
  const r = [...rooms][0];
  r.start = Date.now() - 11000;
  const fix = { lat: 10, lng: 20, time: Date.now(), accuracy: 4 };
  assert.ok(await b.emitWithAck("action", "gps", { ...fix, time: 1 }));
  assert.ok(await b.emitWithAck("action", "gps", { ...fix, accuracy: 100 }));
  for (const s of [a, b])
    assert.equal(await s.emitWithAck("action", "gps", fix), undefined);
  r.players[0].fix!.lat = 11;
  assert.ok(await a.emitWithAck("action", "capture", null));
  r.players[0].fix!.lat = 10;
  assert.ok(await b.emitWithAck("action", "capture", null));
  assert.equal(await a.emitWithAck("action", "capture", null), undefined);
  assert.equal(r.result, "Hunters win");
  const { data } = await import("../apps/api/store");
  assert.equal(data.users[0].xp, 50);
  assert.equal(data.users[1].xp, 15);
  assert.equal(data.matches, 1);
  assert.ok(await a.emitWithAck("action", "score", 5000));
  assert.equal(data.users[0].xp, 50);
  assert.ok(r.players.every((p) => !p.fix));
  assert.ok(await a.emitWithAck("action", "capture", null));
  await a.emitWithAck("action", "leave", null);
  assert.equal(r.players[0].name, "Two");
  await b.emitWithAck("action", "leave", null);
  const sockets = [a, b, c, await player("Four")];
  const { registry, countPoints } = await import("../packages/shared/games");
  assert.equal(
    (await (await fetch(origin + "/api/v1/games")).json()).length,
    25,
  );
  for (const g of registry().slice(1)) {
    await new Promise((resolve) => setTimeout(resolve, 1050));
    const players = sockets.slice(0, Math.max(2, g.min)),
      settings = {
        ...(g.number === 2 ? { laser: "camera" } : {}),
        game: g.slug,
        target: g.low,
        name: g.name,
        limit: players.length,
        lat: 0,
        lng: 0,
        radius: 1000,
        range: 20,
        head: 5,
        minutes: 5,
        public: false,
        points: Array.from(
          { length: countPoints(g.number, g.low) },
          (_, i) => ({ lat: i * 0.001, lng: 0 }),
        ),
      };
    assert.ok(
      await a.emitWithAck("action", "create", {
        ...settings,
        target: g.high + 1,
      }),
    );
    assert.equal(
      await a.emitWithAck("action", "create", settings),
      undefined,
      g.name,
    );
    const room = [...rooms][0];
    for (const client of players.slice(1))
      assert.equal(
        await client.emitWithAck("action", "join", room.code),
        undefined,
      );
    for (const client of players)
      assert.equal(
        await client.emitWithAck("action", "ready", true),
        undefined,
      );
    assert.equal(
      await a.emitWithAck("action", "start", null),
      undefined,
      g.name,
    );
    assert.ok(
      await a.emitWithAck("action", "play", {
        index: 0,
        version: 0,
        answer: "",
      }),
    );
    const round = room.engine!;
    room.start = round.start = Date.now() - 10000;
    if (g.number === 2) {
      const shot = { op: "fire", version: 0, color: 1 };
      assert.equal(await a.emitWithAck("action", "play", shot), undefined);
      assert.equal(round.laser!.players[1].hp, 75);
      assert.ok(await a.emitWithAck("action", "play", shot));
    }
    if (g.tech !== "V" && g.number !== 2)
      for (const client of players)
        assert.equal(
          await client.emitWithAck("action", "gps", {
            lat: 0,
            lng: 0,
            time: Date.now(),
            accuracy: 3,
          }),
          undefined,
        );
    const seat = round.seats.find(
      (p) =>
        round.view(p.name, Date.now(), loc).actions.length &&
        (!round.social || !p.team),
    );
    function loc() {
      return { lat: 0, lng: 0 };
    }
    if (seat && ![4, 10].includes(g.number)) {
      const client = players[data.users.findIndex((u) => u.name === seat.name)];
      assert.equal(
        await client.emitWithAck("action", "play", {
          index: 0,
          version: 0,
          answer: String(seat.a + seat.b),
        }),
        undefined,
        g.name,
      );
    }
    room.end = round.end = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 1100));
    assert.ok(room.result, g.name);
    assert.equal(data.users[0].results?.[0].game, g.slug);
    for (const client of players)
      await client.emitWithAck("action", "leave", null);
  }
  assert.equal(data.matches, 25);
  data.hidden = [0];
  assert.ok(await a.emitWithAck("action", "create", { ...r.settings }));
  assert.equal((await fetch(origin + "/api/v1/games/manhunt")).status, 404);
});
