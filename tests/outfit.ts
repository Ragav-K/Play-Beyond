import { test } from "node:test";
import assert from "node:assert/strict";
import { shirt } from "../apps/web/torso";
import { stableOutfit, matchOutfit } from "../packages/shared/outfit";
const pose = Array.from({ length: 33 }, (_, i) => ({
  x: i % 2 ? 0.36 : 0.64,
  y: i < 20 ? 0.28 : 0.72,
  visibility: 0.9,
}));
const scan = (rgb: number[]) => shirt([pose], 480, 360, () => rgb);
test("shirt sampling and matching fail closed on darkness, missing, unstable and ambiguous outfits", () => {
  const red = scan([205, 45, 40])!,
    blue = scan([30, 45, 210])!,
    green = scan([35, 190, 55])!;
  const players = [red, green, blue].map((outfit, color) => ({
    name: String(color),
    color,
    outfit,
  }));
  assert.equal(matchOutfit(scan([26, 42, 190])!, players, "1"), 2);
  assert.equal(matchOutfit(red, players, "1"), 0);
  assert.equal(matchOutfit(green, players, "1"), -1);
  assert.equal(matchOutfit(scan([220, 200, 50])!, players, "1"), -1);
  assert.equal(
    matchOutfit(
      red,
      [...players, { name: "other", color: 4, outfit: scan([202, 41, 42]) }],
      "1",
    ),
    -1,
  );
  assert.equal(
    matchOutfit(red, [...players, { name: "missing", color: 3 }], "1"),
    -1,
  );
  assert.equal(stableOutfit([red, red, blue, red, red]), undefined);
  assert.deepEqual(stableOutfit([red, red, red, red, red]), red);
  assert.equal(scan([6, 7, 9]), undefined);
  assert.equal(
    shirt([pose, pose], 480, 360, () => [205, 45, 40]),
    undefined,
  );
  assert.equal(
    shirt([pose], 40, 40, () => [205, 45, 40]),
    undefined,
  );
});
