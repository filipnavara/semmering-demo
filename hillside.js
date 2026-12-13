import * as T from "three";

const up = new T.Vector3(0, 1, 0);
const stone = 0xbcb2a2,
  iron = 0x465655,
  concrete = 0xaaa79d;
const point = ([x, y, h]) => new T.Vector3(x, h, -y);

export function hillside(walks, beam, lamps, onTrack) {
  const clear = [];
  function path(a, b, w, stairs, main = false) {
    const v = b.clone().sub(a);
    const side = v.clone().cross(up).normalize();
    const length = Math.hypot(v.x, v.z);
    if (length < 0.015) return;
    const along = (t, x = 0, h = 0) =>
      a
        .clone()
        .addScaledVector(v, t)
        .addScaledVector(side, x)
        .addScaledVector(up, h);
    for (let j = 0; j < length; j += 2) clear.push(along(j / length).toArray());
    if (!stairs) {
      beam(
        along(0, 0, -0.17),
        along(1, 0, -0.17),
        w,
        0.54,
        main ? stone : 0xab9f88,
      );
    } else {
      const n = Math.max(1, Math.ceil(Math.abs(v.y) / 0.17));
      for (let i = 0; i < n; i++) {
        const a = along(i / n, 0, -0.17),
          b = along((i + 1) / n, 0, -0.17);
        a.y = b.y = Math.max(a.y, b.y);
        beam(a, b, w, 0.64, stone);
      }
    }
    if (!stairs && !main) return;
    for (const sign of [-1, 1]) {
      const edge = (t, h) => along(t, sign * (w / 2 - 0.08), h);
      beam(edge(0, 0), edge(1, 0), 0.21, main ? 0.48 : 0.55, concrete);
      beam(edge(0, 1.18), edge(1, 1.18), 0.072, 0.075, iron);
      const count = Math.ceil(length / 2);
      for (let i = 0; i <= count; i++)
        beam(edge(i / count, 0), edge(i / count, 1.18), 0.07, 0.07, iron);
    }
  }
  for (const [stairs, width, line] of walks.paths) {
    const pts = line.map(point);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i].clone().lerp(pts[i - 1], 0.5);
      if (onTrack(p.x, p.y, p.z, width / 2 - 0.5)) continue;
      path(pts[i - 1], pts[i], width, stairs);
    }
  }
  // The footway climbs from Karlín through the lower and upper railway embankments.
  const points = walks.crossing.map(point);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const roof = i === 5 ? 203.72 : i === 11 ? 217.4 : 0;
    path(a, b, 3.15, Math.abs(a.y - b.y) > 1, !roof);
    if (!roof) continue;
    const side = b.clone().sub(a).cross(up).normalize();
    // The lower railway fans out to three lines. Carry its outside
    // tracks past the landing so both parapets clear the rolling stock.
    const at = (t, x, y) =>
      a
        .clone()
        .lerp(b, i === 5 ? 1.27 * t - 0.135 : t)
        .addScaledVector(side, x)
        .setY(y);
    beam(at(0, 0, roof - 0.55), at(1, 0, roof - 0.55), 15, 1.1, concrete);
    for (const f of [-1, 1]) {
      const base = a.y - 0.5;
      beam(
        at(0, f * 3.98, (roof + base) / 2 - 0.5),
        at(1, f * 3.98, (roof + base) / 2 - 0.5),
        4.3,
        roof - base - 1,
        0x928d83,
      );
      for (const t of [0, 1]) {
        beam(
          at(t, f * 1.94, roof - 1),
          at(t, f * 1.94, base),
          0.5,
          0.37,
          stone,
        );
      }
    }
    for (const t of [0, 1]) {
      const edge = (x, h) => at(t, x, roof + h);
      beam(edge(-7.5, -0.4), edge(7.5, -0.4), 0.46, 1.26, stone);
      beam(edge(-7.5, 1.14), edge(7.5, 1.14), 0.08, 0.08, iron);
      beam(edge(-7.5, 0.72), edge(7.5, 0.72), 0.06, 0.06, iron);
      for (let j = -7; j <= 7; j++)
        beam(edge(j, 0.18), edge(j, 1.15), 0.065, 0.065, iron);
    }
    lamps.push([at(0.5, 0, roof - 1.18), at(0.5, 0, a.y + 0.15), 5]);
  }
  return clear;
}
