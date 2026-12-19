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
