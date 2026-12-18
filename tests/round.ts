import { test } from "node:test";
import assert from "node:assert/strict";
import { Round, Seat } from "../apps/api/round";
import { registry } from "../packages/shared/games";
test("stale puzzle input cannot become a final accusation", () => {
  const { r, p, play } = setup(24);
  const other = new Seat("Witness");
  r.seats.push(other);
  play(p);
  play(p);
  assert.throws(() =>
    r.act(other.name, { index: 0, version: 0, answer: "4" }, 5000, loc),
  );
  assert.equal(r.result, "");
});
const origin = { lat: 0, lng: 0 },
  loc = () => origin;
function setup(n: number) {
  const g = registry()[n - 1];
  const r = new Round(
    g,
    {
      ...origin,
      name: "test",
      public: false,
      minutes: 5,
      range: 20,
      head: 5,
      limit: g.min,
      radius: 100,
      game: g.slug,
      target: g.low,
      points: Array(8).fill(origin),
    },
    Array.from({ length: g.min }, (_, i) => "test" + i),
    0,
    300000,
  );
  let now = 0;
  function play(p = r.seats[0], index = 0) {
    r.act(
      p.name,
      { index, answer: String(p.a + p.b), version: p.version },
      (now += 1500),
      loc,
    );
  }
  return { r, play, p: r.seats[0], q: r.seats[1] };
}
test("roles, proximity, objective totals, ties and result lock", () => {
  const { r, p, q } = setup(4);
  assert.notEqual(p.team, q.team);
  assert.ok(!r.near(p, origin, () => undefined));
  p.score++;
  r.best("done");
  r.finish([q], "rewrite");
  assert.deepEqual(r.winners, [p]);
});

for (const n of [4, 7, 9])
  test("course " + n, () => {
    const { r, play, p } = setup(n);
    assert.throws(() =>
      r.act(p.name, { index: 0, version: 0, answer: "" }, 1, () => undefined),
    );
    play();
    assert.throws(() =>
      r.act(p.name, { index: 0, version: 0, answer: "" }, 2800, loc),
    );
    play();
    assert.ok(r.winners?.includes(p));
  });

for (const n of [3, 10, 8, 11, 17])
  test("field " + n, () => {
    const { r, p, q, play } = setup(n);
    if (n === 3 || n === 8) {
      play();
      play();
    }
    if (n === 10) {
      assert.throws(() => play(q));
      r.act(q.name, { index: 0, version: 0, answer: "" }, 6000, loc);
    }
    if (n === 11 || n === 17) {
      r.tick(1000, loc);
      assert.equal(p.score, 0);
      r.tick(2000, (x) => (x === p.name ? origin : undefined));
      r.tick(r.end, loc);
    }
    assert.ok(r.winners?.length);
  });

for (const n of [5, 14, 15, 16, 18])
  test("strategy " + n, () => {
    const { r, p, q, play } = setup(n);
    if (n === 5) {
      play();
      play();
      play(q);
      play(q);
    } else if (n === 18) {
      play();
      r.tick(15000, loc);
      r.tick(30000, loc);
      assert.equal(q.score, -1);
    } else {
      assert.ok(r.view(q.name, 0, loc).board.every((x) => !x.role));
      for (const x of r.team(0)) play(x, 1);
      assert.ok(!r.winners?.includes(p));
    }
    assert.ok(r.winners?.length);
  });

for (const n of [19, 20, 21, 22, 23])
  test("survival " + n, () => {
    const { r, p, play } = setup(n);
    if (n === 23) {
      for (const t of [15000, 20000])
        r.tick(t, (x) => (x === p.name ? origin : undefined));
    } else if (n === 20) {
      play();
      play();
      play(p, 1);
    } else for (let i = 0; i < 10 && !r.result; i++) play();
    assert.ok(r.winners?.includes(p));
  });

for (const n of [6, 12, 13, 24, 25])
  test("objective " + n, () => {
    const { r, p, q, play } = setup(n);
    if (n === 6) play(q);
    else if (n === 24) {
      play();
      play();
      play(p, r.secret);
    } else for (let i = 0; i < 4 && !r.result; i++) play();
    assert.ok(r.winners?.length);
  });
