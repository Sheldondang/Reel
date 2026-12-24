export type Point = { x: number; y: number };
export type Ellipse = { x: number; y: number; w: number; h: number; tilt: number };

/** The ellipse that passes closest to five or more points (least squares on x², xy, y², x, y), or null when they do not
 * lie round one. `w` and `h` are its full axes before it is turned by `tilt` degrees, clockwise on a screen. */
export function fitEllipse(points: Point[]): Ellipse | null {
  if (points.length < 5) return null;
  const mean = (pick: (p: Point) => number) => points.reduce((sum, p) => sum + pick(p), 0) / points.length;
  const [mx, my] = [mean((p) => p.x), mean((p) => p.y)];
  const size = mean((p) => Math.hypot(p.x - mx, p.y - my));
  if (!size) return null;
  const rows = points.map((p) => {
    const [x, y] = [(p.x - mx) / size, (p.y - my) / size];
    return [x * x, x * y, y * y, x, y];
  });
  const m = [0, 1, 2, 3, 4].map((i) => [
    ...[0, 1, 2, 3, 4].map((j) => rows.reduce((sum, r) => sum + r[i] * r[j], 0)),
    rows.reduce((sum, r) => sum + r[i], 0),
  ]);
  for (let i = 0; i < 5; i++) {
    const best = [0, 1, 2, 3, 4].slice(i).reduce((a, b) => (Math.abs(m[b][i]) > Math.abs(m[a][i]) ? b : a), i);
    [m[i], m[best]] = [m[best], m[i]];
    if (Math.abs(m[i][i]) < 1e-9) return null;
    for (let k = 0; k < 5; k++) {
      if (k === i) continue;
      const f = m[k][i] / m[i][i];
      m[k] = m[k].map((v, j) => v - f * m[i][j]);
    }
  }
  const [a, b, c, d, e] = m.map((row, i) => row[5] / row[i]);
  const det = 4 * a * c - b * b;
  if (det <= 1e-9) return null;
  const [cx, cy] = [(b * e - 2 * c * d) / det, (b * d - 2 * a * e) / det];
  const level = 1 + a * cx * cx + b * cx * cy + c * cy * cy;
  const turn = Math.atan2(b, a - c) / 2;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const along = (a * cos * cos + b * cos * sin + c * sin * sin) / level;
  const across = (a * sin * sin - b * cos * sin + c * cos * cos) / level;
  if (!(along > 0 && across > 0)) return null;
  return {
    x: mx + cx * size,
    y: my + cy * size,
    w: (2 * size) / Math.sqrt(along),
    h: (2 * size) / Math.sqrt(across),
    tilt: (turn * 180) / Math.PI,
  };
}
