export const pigments = ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"];
export const paint = [
  "#ff415d",
  "#ffe839",
  "#45fa64",
  "#23efff",
  "#658aff",
  "#ff57f4",
];
export const gear = ["Pulse", "Arc"];
export function detect(pixels: Uint8ClampedArray) {
  const votes = pigments.map(() => 0);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2],
      max = Math.max(r, g, b),
      delta = max - Math.min(r, g, b);
    if (max < 68 || delta < max * 0.46) continue;
    const hue =
      max === r
        ? (g - b) / delta
        : max === g
          ? 2 + (b - r) / delta
          : 4 + (r - g) / delta;
    const nearest = Math.round(hue);
    if (Math.abs(hue - nearest) < 0.39) votes[(nearest + 6) % 6]++;
  }
  return votes.findIndex((n) => n > (pixels.length / 4) * 0.52);
}
// Normalized coordinates keep target positions consistent across screen sizes.
export function drone(slot: number, ms: number) {
  const phase = ms / 1150 + slot * 2.4;
  return {
    x: 0.25 + (slot % 2) * 0.5 + 0.145 * Math.sin(phase),
    y: 0.2 + Math.floor(slot / 2) * 0.3 + 0.091 * Math.cos(phase * 1.3),
  };
}
export type Kit = { color: number; weapon: number };
export type Fighter = Kit & {
  name: string;
  hp: number;
  score: number;
  down: number;
  guard: number;
  ammo: number;
  reload: number;
  shield: number;
  hits: number;
  version: number;
  next: number;
  damageAt: number;
  message: string;
};
