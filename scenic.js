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
