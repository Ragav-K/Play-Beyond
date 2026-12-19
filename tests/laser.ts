import test from "node:test";
import assert from "node:assert/strict";
import { Laser } from "../apps/api/laser";
import { detect, drone } from "../packages/shared/laser";
import { Round } from "../apps/api/round";
import { registry } from "../packages/shared/games";
import { rules } from "../packages/shared/index";
const kits = [
    { weapon: 0, color: 0 },
    { weapon: 1, color: 3 },
  ],
  names = ["One", "Two"],
  online = () => true;
test("colour locks reject noise and identify the six colours", () => {
  for (const [i, rgb] of [
    [255, 10, 15],
    [230, 230, 5],
    [0, 180, 0],
    [0, 255, 255],
    [20, 0, 255],
    [255, 0, 255],
  ].entries())
    assert.equal(detect(new Uint8ClampedArray([...rgb, 255])), i);
  assert.equal(
    detect(new Uint8ClampedArray([125, 120, 130, 255, 255, 0, 0, 255])),
    -1,
  );
});
test("camera shots validate shield, fire rate, reload, respawn and score", () => {
  const l = new Laser(names, kits, true, 0);
  const [a, b] = l.players;
  function act(p: typeof a, op: string, t: number, color = 0) {
    l.act(p.name, { version: p.version, op, color }, t, online);
  }
  act(a, "shield", 5);
  act(b, "fire", 50);
  assert.equal(a.hp, 100);
  assert.throws(() => act(b, "fire", 100));
  act(b, "fire", 2100);
  assert.equal(a.hp, 50);
  act(b, "fire", 3000);
  assert.equal(b.score, 1);
  assert.equal(b.ammo, 6);
  assert.throws(() => act(a, "fire", 3200, 3));
  act(b, "reload", 4000);
  assert.throws(() => act(b, "fire", 4100));
  l.update(6001);
  assert.equal(b.ammo, 12);
  assert.equal(a.hp, 100);
  act(b, "fire", 6100);
  assert.equal(a.hp, 100);
  l.act(
    b.name,
    { op: "fire", version: b.version, color: 0 },
    8000,
    () => false,
  );
  assert.equal(a.hp, 100);
});
test("arena rejects forged damage, stale and repeated shots, ends at target", () => {
  const g = registry()[1];
  const s = rules.parse({
    game: g.slug,
    laser: "arena",
    target: 1,
    name: "duel",
    limit: 2,
    minutes: 1,
    head: 5,
    range: 20,
    radius: 100,
    lat: 0,
    lng: 0,
    public: false,
  });
  const r = new Round(g, s, names, 100, 60100, kits);
  const fire = (at: number, version: number, now = at) =>
    r.act(
      "Two",
      { op: "fire", version, at, ...drone(0, at - 100) },
      now,
      () => undefined,
    );
  assert.throws(() => fire(0, 0));
  assert.throws(() => fire(200, 0, 2000));
  assert.throws(() =>
    r.act("Two", { op: "fire", damage: 100, version: 0 }, 200, () => undefined),
  );
  fire(200, 0);
  assert.throws(() => fire(1100, 0));
  fire(1200, 1);
  assert.equal(r.winners?.[0].name, "Two");
  assert.throws(() => fire(2400, 2));
});
