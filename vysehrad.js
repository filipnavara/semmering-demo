import * as T from "three";
import sites from "./vysehrad-sites.json" with { type: "json" };

// s runs along the passage from Vnislavova towards the tramway.
// t runs along the railway. Heights are absolute metres.
function frame([x, n, a, b]) {
  return (s, t, h) => new T.Vector3(x + a * s - b * t, h, -n - b * s - a * t);
}

export function vysehradCrossings(beam, lamps = []) {
  const concrete = 0xaaa394,
    cap = 0xd4cbb8,
    steel = 0x40565b,
    wall = 0x898273;
  const clearance = [];
  for (const [name, site] of Object.entries(sites)) {
    const p = frame(site),
      h = site[4];
    const stairs = name === "stairs",
      stream = name === "stream";
    const length = stairs ? 8.6 : 8;
    const opening = stairs ? 2.45 : stream ? 6.6 : 5.35;
    const half = opening + 1.5;
    const base = stairs ? 191 : stream ? 189 : 191.5;
    function across(s, t, u, y, w, H, col) {
      beam(p(s, t, y), p(s, u, y), w, H, col);
    }
    function along(s, u, t, y, w, H, col) {
      beam(p(s, t, y), p(u, t, y), w, H, col);
    }
    function fence(s, t, u, y) {
      for (const dy of [0.56, 1.08])
        across(s, t, u, y + dy, 0.077, 0.077, steel);
      const count = Math.ceil((u - t) / 1.7);
      for (let i = 0; i <= count; i++) {
        const d = t + ((u - t) * i) / count;
        beam(p(s, d, y), p(s, d, y + 1.11), 0.088, 0.088, steel);
      }
    }
    // Common slab under all three track beds. Keep the edges outside
    // the ballast and the soffit above the lower passage.
    across(0, -half, half, h - 0.32, length * 2, 0.68, concrete);
    for (const f of [-1, 1]) {
      across(f * length, -half, half, h - 0.22, 0.34, 0.8, steel);
      across(f * length, -half, half, h + 0.15, 0.48, 0.16, cap);
      fence(f * length, -half, half, h + 0.19);
      const t = f * (opening + 0.74);
      along(
        -length,
        length,
        t,
        (h - 0.6 + base) / 2,
        1.5,
        h - 0.6 - base,
        wall,
      );
      along(-length, length, t, h - 0.88, 1.85, 0.56, concrete);
      for (let y = base + 0.55; y < h - 1.25; y += 0.62)
        along(-length, length, f * opening, y, 0.05, 0.035, 0x645f56);
    }
    for (let s = -18; s <= (stream ? 38 : 17); s += 2)
      for (const t of [-opening + 1, 0, opening - 1])
        clearance.push(p(s, t, h - 3).toArray());
    if (stream) {
      // IPR 1000365 and 1000368. The Botič channel passes under
      // separate railway and tram decks with a short open slot.
      along(-12, 46, -1.45, 190.44, 8.35, 0.2, 0x3c656c);
      const grade = (t) => 194.72 - 0.006 * t;
      beam(
        p(24, -11, grade(-11) - 0.37),
        p(24, 11, grade(11) - 0.37),
        22,
        0.7,
        concrete,
      );
      for (const f of [-1, 1]) {
        const t = 8.35 * f;
        along(13, 35, t, 191.78, 1.32, 5.15, wall);
        along(13, 35, t, 193.9, 1.65, 0.53, cap);
        across(24 + f * 10.83, -9, 9, 194.64, 0.42, 0.55, concrete);
        fence(24 + f * 10.83, -9, 9, 194.88);
        along(8, 13, 6 * f, 192.34, 1, 5.9, wall);
      }
      continue;
    }
    const floor = stairs ? 192.56 : 192.68;
    along(
      -length,
      length,
      0,
      floor - 0.2,
      opening * 2,
      0.4,
      stairs ? 0xb7b4a9 : 0x767778,
    );
    for (const s of [-6, -2, 2, 6]) {
      along(s - 0.62, s + 0.62, 0, h - 0.75, 0.31, 0.12, 0xffefc6);
      lamps.push([p(s, 0, h - 0.91), p(s, 0, floor), 3.7]);
    }
    for (const f of [-1, 1]) {
      const end = f * (stairs ? 19 : f < 0 ? 18 : 16);
      const high = stairs ? (f < 0 ? 196.15 : 195.19) : f < 0 ? 192.95 : 193.86;
      const start = f * length;
      if (stairs) {
        // Two runs with a level intermediate landing and stroller strips.
        const rise = (high - floor) / 2;
        for (let j = 0; j < 2; j++) {
          const count = f < 0 ? 10 : j ? 4 : 6;
          const s = start + f * j * 5.2;
          for (let i = 0; i < count; i++)
            across(
              s + (f * (i + 0.5) * 4) / count,
              -opening,
              opening,
              floor + rise * (j + (i + 1) / count) - 0.35,
              4 / count,
              0.7,
              0xbcb8ad,
            );
          across(
            s + f * 4.6,
            -opening,
            opening,
            floor + rise * (j + 1) - 0.35,
            1.2,
            0.7,
            0xbcb8ad,
          );
          for (const t of [-1.7, -1.14])
            beam(
              p(s, t, floor + rise * j + 0.17),
              p(s + 4 * f, t, floor + rise * (j + 1) + 0.17),
              0.25,
              0.18,
              0x969187,
            );
        }
      } else {
        beam(
          p(start, 0, floor - 0.32),
          p(end, 0, high - 0.32),
          opening * 2,
          0.64,
          0x777878,
        );
      }
      for (const side of [-1, 1]) {
        const t = side * (opening + 0.29);
        const bank = stairs ? high : high + 0.36;
        along(start, end, t, (bank + base) / 2, 0.59, bank - base, wall);
        along(start, end, t, bank, 0.72, 0.21, cap);
        if (stairs) {
          for (const s of [start, (start + end) / 2, end]) {
            const y =
              s === start ? floor : s === end ? high : (floor + high) / 2;
            beam(
              p(s, side * 2.19, y),
              p(s, side * 2.19, y + 1),
              0.072,
              0.072,
              steel,
            );
          }
          beam(
            p(start, side * 2.19, floor + 1),
            p(end, side * 2.19, high + 1),
            0.09,
            0.09,
            steel,
          );
        }
      }
    }
    if (!stairs) {
      // Footpath on the south-east side of the opening, cycleway beside it.
      for (const [s, u, y, Y] of [
        [-18, -8, 192.95, floor],
        [-8, 8, floor, floor],
        [8, 16, floor, 193.86],
      ]) {
        beam(p(s, -3.3, y + 0.02), p(u, -3.3, Y + 0.02), 3.93, 0.035, 0xbab5a8);
        beam(
          p(s, -1.24, y + 0.025),
          p(u, -1.24, Y + 0.025),
          0.13,
          0.035,
          0xe9e5d4,
        );
      }
    }
  }
  return clearance;
}

// Exclude plants sampled on the original filled embankment.
const crossings = Object.values(sites);
export function byPassage(x, z) {
  if (x < -3172 || x > -2928 || z < -799 || z > -558) return false;
  return crossings.some(([east, north, a, b], i) => {
    const dx = x - east,
      dn = -z - north;
    const s = a * dx + b * dn;
    return (
      s >= -20 &&
      s <= (i === 1 ? 38 : 20) &&
      Math.abs(a * dn - b * dx) < (i === 0 ? 4 : 8)
    );
  });
}
