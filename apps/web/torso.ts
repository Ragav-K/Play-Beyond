type Point = { x: number; y: number; visibility: number };
// Video uses centred object-fit: cover. Its centre stays at (0.5, 0.5).
export function torsoAtSight(poses: Point[][]) {
  return !!centredPose(poses);
}
function centredPose(poses: Point[][]) {
  let selected: Point[] | undefined;
  for (const pose of poses) {
    const corners = [11, 12, 24, 23].map((i) => pose[i]);
    if (corners.some((p) => !p || !(p.visibility >= 0.55))) continue;
    const crosses = corners.map((a, i) => {
      const b = corners[(i + 1) % 4];
      return (b.x - a.x) * (0.5 - a.y) - (b.y - a.y) * (0.5 - a.x);
    });
    if (crosses.every((d) => d > 0.0002) || crosses.every((d) => d < -0.0002)) {
      if (selected) return;
      selected = corners;
    }
  }
  return selected;
}

export function shirt(
  poses: Point[][],
  width: number,
  height: number,
  read: (x: number, y: number) => ArrayLike<number>,
) {
  const corners = centredPose(poses);
  if (!corners) return;
  const [a, b, c, d] = corners;
  if (Math.abs(a.x - b.x) * width < 26 || Math.abs(d.y - a.y) * height < 36)
    return;
  const result: number[] = [];
  for (let row = 0; row < 3; row++) {
    const pixels: number[][] = [];
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 11; i++) {
        const u = 0.22 + 0.056 * i,
          v = 0.2 + row * 0.21 + j * 0.04;
        const coord = (k: "x" | "y") =>
          (1 - v) * ((1 - u) * a[k] + u * b[k]) +
          v * ((1 - u) * d[k] + u * c[k]);
        const x = Math.floor(coord("x") * width),
          y = Math.floor(coord("y") * height);
        if (x < 0 || y < 0 || x >= width || y >= height) return;
        const rgb = read(x, y);
        pixels.push([rgb[0], rgb[1], rgb[2]]);
      }
    const means = [0, 1, 2].map(
      (k) => pixels.reduce((s, p) => s + p[k], 0) / pixels.length,
    );
    const total = means[0] + means[1] + means[2];
    if (total < 60 || total > 738) return;
    const contrast = Math.sqrt(
      pixels.reduce((s, p) => s + ((p[0] + p[1] + p[2] - total) / 3) ** 2, 0) /
        pixels.length,
    );
    result.push(
      ...[
        (255 * means[0]) / total,
        (255 * means[1]) / total,
        total / 3,
        contrast,
      ].map(Math.round),
    );
  }
  return result;
}
