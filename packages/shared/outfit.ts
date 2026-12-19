// Three horizontal shirt bands. Each stores normalized red and green,
// brightness and contrast. Neither images nor pose landmarks are transmitted.
export type OutfitPlayer = { name: string; color: number; outfit?: number[] };
export const outfitSize = 12;
export function outfitDistance(a: number[], b: number[]) {
  let sum = 0;
  for (let i = 0; i < outfitSize; i += 4) {
    const dr = a[i] - b[i],
      dg = a[i + 1] - b[i + 1];
    sum +=
      dr * dr +
      dg * dg +
      (dr + dg) ** 2 +
      ((a[i + 2] - b[i + 2]) * 0.45) ** 2 +
      ((a[i + 3] - b[i + 3]) * 0.7) ** 2;
  }
  return Math.sqrt(sum / 3);
}
export function matchOutfit(
  sample: number[],
  players: OutfitPlayer[],
  self: string,
) {
  if (players.length < 2 || players.some((p) => !p.outfit)) return -1;
  const ranked = players
    .map((p) => ({ p, d: outfitDistance(sample, p.outfit!) }))
    .sort((a, b) => a.d - b.d);
  const [best, next] = ranked;
  return best.p.name !== self &&
    best.d < 21 &&
    next.d - best.d > 13 &&
    best.d < next.d * 0.65
    ? best.p.color
    : -1;
}
export function stableOutfit(samples: number[][]) {
  if (samples.length < 5) return;
  const median = samples[0].map(
    (_, i) =>
      samples.map((s) => s[i]).sort((a, b) => a - b)[
        Math.floor(samples.length / 2)
      ],
  );
  if (samples.every((s) => outfitDistance(s, median) < 13)) return median;
}
