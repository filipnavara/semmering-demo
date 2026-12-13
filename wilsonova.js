import access from "./wilsonova-access.json" with { type: "json" };
import * as T from "three";

// A transverse section through the station forecourt. s follows the street
// northward and d is the lateral distance in metres towards the platforms.
// Use the same basis for the three joints and the paving mask in streets.py.
export const transverse = new T.Vector3(2, 0, 1).normalize();
export function stationPoint(s, d, h) {
  return new T.Vector3(-2121.4 + (s - 2793.4) * 0.5, h, -s).addScaledVector(
    transverse,
    d,
  );
}
const smooth = T.MathUtils.smoothstep;
const height = (s) =>
  210.55 - 0.31 * smooth(s, 2700, 2793.4) - 0.87 * smooth(s, 2793.4, 2847);
export function stationJoint(s, d) {
  const p = stationPoint(s, d, height(s));
  return [p.x, -p.z, p.y];
}

// The outer lanes of the six-lane boulevard peel off on both sides.
// The narrow forks widen into the two and three lane ramps before the
// bridges start. Each strip shares its neighbour's exact edge vertices.
export function forecourt(panel, beam, lamps, clearance, level) {
  const road = 0x5b5e61,
    paint = 0xeee9d9,
    kerb = 0xbfb8ab,
    steel = 0x41545a;

  const center = (s) => 1.15 * (1 - smooth(s, 2650, 2720));
  const median = (s) => 0.95 * (1 - smooth(s, 2690, 2785));
  const through = (s) => median(s) + 6.8;
  const inner = (s, f) =>
    through(s) +
    smooth(s, 2700, 2769) * (f < 0 ? 5 : 5.9) +
    (f > 0 ? 1.0 * smooth(s, 2780, 2847) : 0);
  const outer = (s, f) =>
    inner(s, f) +
    3.4 +
    (f < 0
      ? 4.4 * smooth(s, 2706, 2769)
      : 3.025 * smooth(s, 2715, 2770) + 3.025 * smooth(s, 2780, 2847));
  function point(s, d, h = 0) {
    const p = stationPoint(s, center(s) + d, height(s));
    if (level && s < 2665)
      p.y = T.MathUtils.lerp(level(p) + 0.015, p.y, smooth(s, 2648, 2665));
    p.y += h;
    return p;
  }
  for (const f of [-1, 1]) {
    const end = f < 0 ? 2769 : 2847;
    const at = (s, d, h) => point(s, f * d, h);
    const mainEdge = (s) => through(s) + 2.75 * smooth(s, 2710, 2769);
    const rampEdge = (s) =>
      inner(s, f) - (f < 0 ? 0.6 : 0.775) * smooth(s, 2710, 2769);
    const shoulder = (s) =>
      outer(s, f) + (f < 0 ? 0.6 : 0.775) + 1.6 * (1 - smooth(s, 2670, 2750));
    for (let s = 2648; s < Math.max(end, 2793.4);) {
      const t = Math.min(s + 2, s < 2769 ? 2769 : s < 2793.4 ? 2793.4 : end);
      function band(a, b, y, c) {
        panel(
          c,
          at(s, a(s), y),
          at(s, b(s), y),
          at(t, b(t), y),
          at(t, a(t), y),
        );
      }
      function mark(d, width = 0.15) {
        band(
          (k) => d(k) - width / 2,
          (k) => d(k) + width / 2,
          0.041,
          paint,
        );
      }
      function wall(d, top, base, c) {
        panel(
          c,
          at(s, d(s), top),
          at(t, d(t), top),
          at(t, d(t), base),
          at(s, d(s), base),
        );
      }
      const dash = Math.floor((s - 2648) / 2) % 3 === 0;
      if (s < 2793.4) {
        band(() => 0, mainEdge, 0, road);
        if (s < 2785) {
          band(() => 0, median, 0.14, kerb);
          wall(median, 0.14, 0, kerb);
        }
        mark((k) => median(k) + 0.14, 0.12);
        if (dash) mark((k) => median(k) + 3.4);
        if (s >= 2700 || dash) mark((k) => through(k) - 0.22);
        if (s >= 2710) {
          band(through, mainEdge, 0.14, kerb);
          wall(through, 0.14, 0, kerb);
          wall(mainEdge, 0.14, -1.2, kerb);
        }
        clearance.push(at(s, 3.4, 0).toArray());
      }
      if (s < end) {
        const inside = (k) => inner(k, f),
          outside = (k) => outer(k, f);
        band(rampEdge, shoulder, 0, road);
        band(outside, shoulder, 0.14, kerb);
        if (f > 0 && s < 2780) {
          // Paved station frontage, narrowing beside the annex.
          const plaza = (k) =>
            shoulder(k) +
            (13 - 11 * smooth(k, 2700, 2760)) * (1 - smooth(k, 2760, 2780));
          band(shoulder, plaza, 0.14, 0xb6afa1);
          wall(plaza, 0.14, -0.85, kerb);
        }
        wall(outside, 0.14, 0, kerb);
        wall(shoulder, 0.14, -1.7, kerb);
        mark((k) => outside(k) - 0.22);
        if (s >= 2700) mark((k) => inside(k) + 0.22);
        if (s >= 2710) {
          band(rampEdge, inside, 0.14, kerb);
          wall(inside, 0.14, 0, kerb);
          wall(rampEdge, 0.14, -1.2, kerb);
        }
        // Painted islands separate the branches before the parapets rise.
        if (s >= 2700 && s < 2769) {
          band(mainEdge, rampEdge, 0, road);
          if (s >= 2720 && dash) {
            panel(
              paint,
              at(s, mainEdge(s), 0.04),
              at(s + 0.4, mainEdge(s + 0.4), 0.04),
              at(t, rampEdge(t), 0.04),
              at(t - 0.4, rampEdge(t - 0.4), 0.04),
            );
          }
        }
        if (dash && s >= 2740) {
          const lanes = f === 1 && s >= 2800 ? 3 : 2;
          for (let j = 1; j < lanes; j++)
            mark((k) => T.MathUtils.lerp(inside(k), outside(k), j / lanes));
        }
        if (s >= 2710) {
          const post = (k) => at(k, shoulder(k) - 0.14, 0.14);
          const a = post(s),
            b = post(t);
          beam(a, a.clone().add(new T.Vector3(0, 1, 0)), 0.08, 0.08, steel);
          for (const y of [0.42, 1])
            beam(
              a.clone().setY(a.y + y),
              b.clone().setY(b.y + y),
              0.08,
              0.08,
              steel,
            );
        }
        clearance.push(at(s, (inside(s) + outside(s)) / 2, 0).toArray());
      }
      s = t;
    }
    for (let s = 2664; s < end; s += 34) {
      const d = shoulder(s) - 0.48;
      beam(at(s, d, 0.14), at(s, d, 7.5), 0.16, 0.16, steel);
      beam(at(s, d, 7.5), at(s, d - 2.8, 7.5), 0.22, 0.16, steel);
      lamps.push([at(s, d - 2.8, 7.35), at(s, d - 2.8, 0.08), 7]);
    }
    for (const s of [2680, 2748]) {
      for (const lane of [1.7, 5.1]) {
        const p = (u, v) => at(s + f * u, median(s + f * u) + lane + v, 0.05);
        panel(paint, p(-2, -0.12), p(-2, 0.12), p(0.5, 0.12), p(0.5, -0.12));
        panel(paint, p(0.4, -0.66), p(0.4, 0.66), p(2, 0), p(2, 0));
      }
    }
  }
}

// The 4 m terrain grid rounds the top of the cut into the descending
// slip roads. Trim only the upper bank, leaving the tramway below intact.
export function gradeWilsonova(heights, w, base, step) {
  gradeAccess(heights, w, base, step);
  for (
    let j = Math.floor((2750 - base[1]) / step);
    j * step + base[1] < 2915;
    j++
  ) {
    for (
      let i = Math.floor((-2160 - base[0]) / step);
      i * step + base[0] < -2030;
      i++
    ) {
      const x = base[0] + i * step + 2121.4,
        n = base[1] + j * step - 2793.4;
      const s = 2793.4 + 0.8 * (n + 0.5 * x),
        d = (2 * x - n) / Math.sqrt(5);
      let ceiling;
      if (s > 2770 && s < 2820 && d > -22 && d < -9)
        ceiling = 210.1 - (s - 2769) * 0.026;
      else if (s > 2835 && s < 2884 && d > -21 && d < -5)
        ceiling = 209.25 - Math.max(0, s - 2843) * 0.075;
      else if (s > 2845 && s < 2880 && d > 9 && d < 27)
        ceiling = 209.1 - (s - 2845) * 0.09;
      else continue;
      const k = j * w + i;
      heights[k] = Math.min(heights[k], Math.round(ceiling * 100));
    }
  }
}

// Station access at km 6.30. Preserve the mapped open slot between
// the two bores. Only lower terrain within reach of the curved cut.
function gradeAccess(heights, w, base, step) {
  const radius = 2.6 + step * Math.SQRT2;
  for (let i = 1; i < access.service.length; i++) {
    const [x, n, h] = access.service[i - 1],
      [X, N, H] = access.service[i];
    const dx = X - x,
      dn = N - n,
      len2 = dx * dx + dn * dn;
    const lo = (v, b) => Math.floor((v - radius - b) / step);
    for (
      let j = lo(Math.min(n, N), base[1]);
      base[1] + step * j <= Math.max(n, N) + radius;
      j++
    ) {
      for (
        let k = lo(Math.min(x, X), base[0]);
        base[0] + step * k <= Math.max(x, X) + radius;
        k++
      ) {
        const u = base[0] + k * step - x,
          v = base[1] + j * step - n;
        const t = T.MathUtils.clamp((u * dx + v * dn) / len2, 0, 1);
        const distance = Math.hypot(u - t * dx, v - t * dn);
        if (distance > radius) continue;
        const floor = T.MathUtils.lerp(h, H, t);
        const y = floor - 0.36 + Math.max(0, distance - 3.1) * 0.32;
        heights[j * w + k] = Math.min(heights[j * w + k], Math.floor(y * 100));
      }
    }
  }
}

export function serviceUnderpass(panel, beam, lamps, clearance) {
  const path = access.service.map(([x, n, y]) => new T.Vector3(x, y, -n));
  for (let n = 2450; n <= 2510; n += 2.7) {
    const x = -2234 + 0.39 * (n - 2478);
    const p = new T.Vector3(
      x - 0.6,
      n < 2478 ? 210.35 - (2478 - n) * 0.005 : 210.35,
      -n,
    );
    beam(p, p.clone().add(new T.Vector3(-4.4, 0, -1.72)), 0.1, 0.022, 0xdedbcf);
  }
  const right = path.map((p, i) =>
    path[Math.min(i + 1, path.length - 1)]
      .clone()
      .sub(path[Math.max(0, i - 1)])
      .cross(new T.Vector3(0, 1, 0))
      .normalize(),
  );
  const at = (i, x, y = 0) =>
    path[i]
      .clone()
      .addScaledVector(right[i], x)
      .add(new T.Vector3(0, y, 0));
  for (let i = 1; i < path.length; i++) {
    const covered = (i >= 8 && i <= 10) || (i >= 12 && i <= 14);
    const strip = (a, b, h, c) =>
      panel(c, at(i - 1, a, h), at(i - 1, b, h), at(i, b, h), at(i, a, h));
    const width = 2.45;
    const start = path[i - 1],
      end = path[i],
      count = Math.ceil(start.distanceTo(end) / 2);
    strip(-width, width, 0, covered ? 0x393e42 : 0x5b5e61);
    for (let j = 0; j < count; j++)
      clearance.push(
        start
          .clone()
          .lerp(end, j / count)
          .toArray(),
      );
    for (const f of [-1, 1]) {
      strip(f * 1.83, f * 1.94, 0.035, 0xeee9d9);
      strip(f * 2.08, f * width, 0.12, 0xbab5a8);
      beam(
        at(i - 1, f * 2.08, 0.06),
        at(i, f * 2.08, 0.06),
        0.1,
        0.13,
        0xa9a299,
      );
      const edge = (j, d = 0) =>
        at(
          j,
          f * (width + d),
          Math.max(0.15, (f === 1 && j >= 13 ? 210.38 : 209.54) - path[j].y),
        );
      panel(
        covered ? 0x77756f : 0xaaa79c,
        at(i - 1, f * width, -0.1),
        at(i, f * width, -0.1),
        edge(i),
        edge(i - 1),
      );
      panel(0xbcb5a6, edge(i - 1), edge(i), edge(i, 0.48), edge(i - 1, 0.48));
      if (f === 1 && i >= 14) {
        // The forecourt is the roof of the neighbouring garage. Carry
        // the pavement up to the coping, above the uneven ground mesh.
        const lot = (j) => {
          const n = -path[j].z;
          return new T.Vector3(-2234 + 0.39 * (n - 2478), 210.31, -n);
        };
        const rim = (j) => edge(j, 0.4).setY(210.31);
        panel(0x636468, rim(i - 1), rim(i), lot(i), lot(i - 1));
        const base = (p) => p.clone().setY(206);
        panel(0x98948c, lot(i - 1), lot(i), base(lot(i)), base(lot(i - 1)));
        if (i === 14) {
          const a = new T.Vector3(-2262.6, 210.09, -2441),
            b = new T.Vector3(-2249, 210.09, -2441);
          panel(0x636468, a, b, lot(13), rim(13));
        }
      }
      if (!covered) {
        const a = edge(i - 1, 0.2),
          b = edge(i, 0.2);
        const up = new T.Vector3(0, 0.92, 0);
        beam(a.clone().add(up), b.clone().add(up), 0.07, 0.08, 0x43545a);
        for (let j = 0; j < count; j++) {
          const p = a.clone().lerp(b, j / count);
          beam(p, p.clone().add(up), 0.075, 0.075, 0x43545a);
        }
      }
    }
    if (covered) {
      const light = start.clone().lerp(end, 0.5);
      lamps.push([light.clone().setY(209), light, 3]);
    }
  }
}
