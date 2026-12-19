type Point = { x: number; y: number; visibility: number };
// Video uses centred object-fit: cover. Its centre stays at (0.5, 0.5).
export function torsoAtSight(poses: Point[][]) {
  let hits = 0;
  for (const pose of poses) {
    const corners = [11, 12, 24, 23].map((i) => pose[i]);
    if (corners.some((p) => !p || !(p.visibility >= 0.55))) continue;
    const crosses = corners.map((a, i) => {
      const b = corners[(i + 1) % 4];
      return (b.x - a.x) * (0.5 - a.y) - (b.y - a.y) * (0.5 - a.x);
    });
    if (crosses.every((d) => d > 0.0002) || crosses.every((d) => d < -0.0002))
      hits++;
  }
  return hits === 1;
}
