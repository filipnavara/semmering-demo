import * as T from "three";

// A temporary height field for planning clear sightlines. Use the same grid
// as the terrain so the flight can be calculated once, independent of FPS.
export function flightPlanner(heights, w, step, base) {
  let roof = heights.slice();
  const col = (x) => Math.round((x - base[0]) / step),
    row = (z) => Math.round((-z - base[1]) / step);
  function mark(x, z, X, Z, h) {
    for (let j = row(Z); j <= row(z); j++)
      for (let i = col(x); i <= col(X); i++) {
        const k = j * w + i;
        if (roof[k] < h * 100) roof[k] = Math.ceil(h * 100);
      }
  }
  function buildings(p) {
    for (let i = 0; i < p.length; i += 9) {
      const x = Math.min(p[i], p[i + 3], p[i + 6]),
        X = Math.max(p[i], p[i + 3], p[i + 6]);
      const z = Math.min(p[i + 2], p[i + 5], p[i + 8]),
        Z = Math.max(p[i + 2], p[i + 5], p[i + 8]);
      mark(x, z, X, Z, Math.max(p[i + 1], p[i + 4], p[i + 7]));
    }
  }
  function plan(pos, smichov, end) {
    const angles = [];
    // Check the view towards both cars from several positions on a rising arc.
    const stride = 4;
    for (let d = 0; d <= end + stride; d += stride) {
      const s = d - smichov,
        center = pos(s - 7, 0, 2.4),
        outside = pos(s + 18, 35, 2.4);

      let angle = 0.38;
      for (const t of [pos(s - 18, 0, 2.6), center, pos(s + 4, 0, 2.6)]) {
        for (let i = 3; i <= 24; i++) {
          const u = i / 24;
          const x = t.x + (outside.x - t.x) * u,
            z = t.z + (outside.z - t.z) * u;
          const h = roof[row(z) * w + col(x)] / 100;
          if (h > t.y - 1)
            angle = Math.max(angle, Math.atan2(h + 2 - t.y, 42 * u));
        }
      }
      angles.push(Math.min(angle, 1.31));
    }
    // Raise the camera in advance, then ease it back down past the obstruction.
    for (let i = 1; i < angles.length; i++)
      angles[i] = Math.max(angles[i], angles[i - 1] - 0.042);
    for (let i = angles.length - 2; i >= 0; i--)
      angles[i] = Math.max(angles[i], angles[i + 1] - 0.042);
    const smooth = angles.map((a, i) => {
      let sum = 0;
      for (let j = -5; j <= 5; j++)
        sum += (angles[i + j] ?? a) * (6 - Math.abs(j));
      return sum / 36 + 0.035;
    });
    roof = null;
    return (s, aspect) => {
      const u = (s + smichov) / stride,
        i = Math.floor(u);
      const incline = T.MathUtils.lerp(
        smooth[i],
        smooth[i + 1] ?? smooth[i],
        u - i,
      );
      const target = pos(s - 7, 0, 2.3);
      const distance = 44 * Math.max(1, 0.86 / aspect);
      const eye = pos(s + 18, 35)
        .sub(target)
        .setY(0)
        .setLength(distance * Math.cos(incline))
        .add(target);
      eye.y += distance * Math.sin(incline);
      return { eye, target };
    };
  }
  return { buildings, mark, plan };
}

// Pan alongside the spans, holding a wide enough shot to see the arches
// and the lower railway rather than tracking each change in train heading.
export function spans(s, pos, aspect, eye, target) {
  for (const [mid, along] of [
    [2915, -27],
    [3567, 35],
  ]) {
    const x = s - 7 - mid;
    if (Math.abs(x) > 170) continue;
    // The head of the lower viaduct meets a wooded slope.
    const wooded = mid === 2915 && x > 0;
    const weight =
      1 -
      T.MathUtils.smoothstep(Math.abs(x), wooded ? 35 : 50, wooded ? 125 : 170);
    const focus = pos(mid + x * 0.77, 0, -4.8);
    const distance = Math.max(1, 1.09 / aspect);
    const view = pos(
      mid + along + x * 0.22,
      -98 * distance,
      22 * distance + 44 * T.MathUtils.smoothstep(Math.abs(x), 50, 110),
    );
    eye.lerp(view, weight);
    eye.y += weight * (1 - weight) * (wooded ? 205 : 155);
    target.lerp(focus, weight);
  }
}

// One continuous flight past the western terrace, across the ridge and
// around the church. Keyframes are in metres from Praha-Vysočany.
const tour = [
  [4470, -855, 300, -3160, -755, 235, -3300],
  [4620, -1010, 317, -3130, -970, 245, -3220],
  [4780, -1208, 315, -3115, -1120, 271, -3208],
  [4880, -1248, 291, -3170, -1160, 275, -3203],
  [4980, -1254, 305, -3254, -1166, 270, -3205],
  [5110, -1357, 339, -3470, -1232, 239, -3390],
  [5220, -1370, 294, -3635, -1250, 214, -3525],
  [5310, -1307, 282, -3670, -1250, 212, -3521],
  [5440, -1370, 330, -3560, -1540, 212, -3250],
  [5590, -1710, 339, -3330, -1800, 212, -3070],
  [5710, -1930, 304, -3095, -1870, 210, -2950],
  [5860, -2040, 248, -2860, -1998, 212, -2860],
];
function sample(d, offset) {
  const start = tour.findIndex((k) => k[0] >= d);
  const i = Math.max(0, start - 1);
  const a = tour[i],
    b = tour[i + 1],
    before = tour[Math.max(i - 1, 0)],
    after = tour[Math.min(i + 2, tour.length - 1)];
  const length = b[0] - a[0],
    t = (d - a[0]) / length;
  const v = new T.Vector3();
  for (let j = offset; j < offset + 3; j++) {
    const m = (length * (b[j] - before[j])) / (b[0] - before[0]);
    const n = (length * (after[j] - a[j])) / (after[0] - a[0]);
    v.setComponent(
      j - offset,
      a[j] +
        t *
          (m +
            t *
              (3 * (b[j] - a[j]) -
                2 * m -
                n +
                t * (2 * (a[j] - b[j]) + m + n))),
    );
  }
  return v;
}
export function ridgeTour(d, eye, target) {
  if (d <= 4470 || d >= 5860) return 0;
  const mix =
    T.MathUtils.smoothstep(d, 4470, 4620) *
    (1 - T.MathUtils.smoothstep(d, 5710, 5860));
  eye.lerp(sample(d, 1), mix);
  target.lerp(sample(d, 4), mix);
  return mix;
}
