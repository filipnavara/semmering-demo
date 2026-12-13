import * as T from "three";

// A temporary height field for planning clear sightlines. Use the same grid
// as the terrain so the flight can be calculated once, independent of FPS.
export function flightPlanner(heights, w, step, base) {
  const roof = heights.slice();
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
    return (s, aspect) => {
      const u = Math.max(0, (s + smichov) / stride),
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
  return {
    buildings,
    mark,
    plan,
    height: (x, z) => roof[row(z) * w + col(x)] / 100,
  };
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
const ridge = [
  [4470, -855, 300, -3160, -755, 235, -3300],
  [4620, -1010, 317, -3130, -970, 245, -3220],
  [4780, -1208, 315, -3115, -1120, 271, -3208],
  [4880, -1248, 291, -3170, -1160, 275, -3203],
  [4980, -1254, 305, -3254, -1166, 270, -3205],
  [5110, -1357, 339, -3470, -1232, 239, -3390],
  [5220, -1370, 294, -3635, -1250, 214, -3525],
  [5310, -1307, 282, -3670, -1250, 212, -3521],
  [5440, -1370, 330, -3560, -1330, 283, -3150],
  [5590, -1710, 339, -3330, -1800, 212, -3070],
  [5710, -1930, 304, -3095, -1870, 210, -2950],
  [5860, -2040, 248, -2860, -1998, 212, -2860],
];
// Metres from hlavní nádraží. Cross the square in front of the museum
// then cross Wilsonova and arc around the basilica on náměstí Míru.
const vinohrady = [
  [315, -2445, 292, -2415, -2325, 219, -2325],
  [390, -2525, 277, -2378, -2394, 223, -2260],
  [424, -2552, 277, -2322, -2405, 222, -2250],
  [495, -2620, 300, -2270, -2490, 228, -2150],
  [565, -2550, 282, -2300, -2490, 227, -2150],
  [660, -2390, 330, -2320, -2480, 226, -2147],
  [765, -2220, 360, -2100, -2360, 235, -1980],
  [855, -2180, 345, -1900, -2135, 260, -1740],
  [960, -2166, 318, -1797, -2042, 268, -1764],
  [1040, -2165, 295, -1729, -2048, 268, -1766],
  [1140, -2083, 313, -1644, -2036, 268, -1761],
  [1240, -2030, 351, -1570, -2140, 252, -1650],
  [1360, -2060, 359, -1410, -2180, 239, -1370],
];
function sample(tour, d, offset) {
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
function flight(tour, d, eye, target) {
  if (d <= tour[0][0] || d >= tour.at(-1)[0]) return 0;
  const mix =
    T.MathUtils.smoothstep(d, tour[0][0], tour[1][0]) *
    (1 - T.MathUtils.smoothstep(d, tour.at(-2)[0], tour.at(-1)[0]));
  eye.lerp(sample(tour, d, 1), mix);
  target.lerp(sample(tour, d, 4), mix);
  return mix;
}
export function ridgeTour(d, eye, target) {
  return flight(ridge, d, eye, target);
}
export function vinohradyTour(d, eye, target, aspect) {
  const weight = flight(vinohrady, d, eye, target);
  if (weight && aspect < 0.8) {
    const widen =
      T.MathUtils.smoothstep(d, 855, 960) *
        (1 - T.MathUtils.smoothstep(d, 1140, 1240)) +
      T.MathUtils.smoothstep(d, 320, 390) *
        (1 - T.MathUtils.smoothstep(d, 660, 765));
    eye.lerp(target, -widen * (0.8 / aspect - 1));
  }
  return weight;
}

// A fixed tripod for each pass. Check both shoulders of the railway for a
// clear sightline to the train on approach, at the camera and on departure.
export function trackside(pos, smichov, end, height) {
  const special = [
    // camera chainage, lateral distance, height
    [62, 3.55, 2.85],
    [1385, 40, 13],
    [2910, 60, 28],
    [6156, 3.35, 2.72],
    [7360, -94, 149],
    [9105, 47, 21],
    [9900, -84, 22],
    [10815, -3.65, 3.25],
    [13688, -82, 18],
    [14340, -86, 17],
    [15378, 4.2, 2.6],
    [18723, -4, 2.65],
  ];
  const sites = [];
  function append(endAt, step, underground = false) {
    const from = sites.at(-1)?.end ?? 0;
    const count = Math.ceil((endAt - from) / step);
    const length = (endAt - from) / count;
    for (let i = 0; i < count; i++) {
      const start = from + i * length,
        finish = start + length;
      const shot = special.find(
        ([d]) => d >= start && (d < finish || finish >= end - 0.01),
      );
      const anchor = shot?.[0] ?? Math.round(start + 0.5 * length);
      sites.push({ end: finish, anchor, shot, underground });
    }
  }
  append(1260, 210);
  append(1510, 250);
  append(2790, 215);
  append(3040, 250);
  append(3735, 210);
  append(5182, 410, true);
  append(6010, 210);
  append(6250, 240);
  append(6532, 160);
  append(7819, 400, true);
  append(9780, 212);
  append(10000, 220);
  append(10665, 210);
  append(10872, 207);
  append(13578, 177);
  append(13810, 232);
  append(14235, 177);
  append(14460, 225);
  append(15245, 177);
  append(15443, 198);
  append(end, 177);
  const point = (d, x = 0, y = 0) => pos(d - smichov, x, y);
  function choose(anchor, index) {
    const first = index % 2 ? 1 : -1;
    let best,
      score = Infinity;
    for (const side of [first, -first]) {
      for (const width of [index % 3 === 0 ? 10 : 17, 26]) {
        const eye = point(anchor, side * width, 3.35);
        let rise = 0;
        for (const offset of [-83, -46, -22, 0, 22, 46, 83]) {
          const focus = point(anchor + offset, 0, 2.8);
          for (let j = 2; j <= 20; j++) {
            const t = j / 20;
            const x = focus.x + (eye.x - focus.x) * t,
              z = focus.z + (eye.z - focus.z) * t;
            rise = Math.max(
              rise,
              (height(x, z) + 0.9 - focus.y) / t + focus.y - eye.y,
            );
          }
        }
        const cost = rise + (width === 26 ? 3 : 0) + (side === first ? 0 : 1);
        if (cost < score) {
          score = cost;
          eye.y += Math.min(50, rise);
          best = eye;
        }
      }
    }
    return best;
  }
  return (distance, middle, suburban) => {
    const index = sites.findIndex((site) => site.end >= distance);
    const site = sites[index < 0 ? sites.length - 1 : index];
    const { anchor, shot, underground } = site;
    if (!site.eye)
      site.eye = shot
        ? point(...shot)
        : underground
          ? point(anchor, index % 2 ? 89 : -89, 158)
          : choose(anchor, index);
    const center = middle + smichov;
    // Follow the leading cab in, let the carriages run through the frame,
    // then follow the tail out. The camera itself stays planted.
    const lead = suburban ? 21 : 8;
    const watch = center + lead * Math.tanh((anchor - center) / (lead * 2.6));
    const viaduct = anchor === 13688 || anchor === 14340;
    const target = point(
      watch,
      0,
      underground ? 34 : viaduct ? -5 : suburban ? 2.86 : 2.33,
    );
    return { eye: site.eye.clone(), target };
  };
}

// Keep the railway in the foreground as the train passes the offices.
const waltrovka = [
  [7180, -5980, 357, 623, -6040, 287, 475],
  [7320, -6090, 371, 634, -6180, 284, 469],
  [7470, -6250, 360, 635, -6302, 282, 463],
  [7615, -6388, 361, 634, -6449, 283, 457],
  [7740, -6542, 362, 626, -6585, 284, 451],
  [7850, -6710, 393, 569, -6666, 290, 443],
  [7950, -6795, 417, 531, -6709, 292, 437],
  [8090, -6850, 342, 570, -6880, 294, 445],
];
export function waltrovkaTour(s, eye, target, aspect) {
  const weight = flight(waltrovka, s, eye, target);
  if (weight && aspect < 1.1)
    eye.lerp(target, -weight * (1.1 / aspect - 1) * 0.52);
  return weight;
}
