// Plan coordinates are metres east and north, y is elevation. Index
// individual triangles: an XY query may hit both a road and a flyover.
export function streetIndex(data, layer = 3) {
  const size = 12,
    cells = new Map();
  const key = (x, n) => x * 65536 + n;
  const triangles = [];
  for (let i = 0; i < data.length;) {
    const u = data.readFloatLE(i),
      v = data.readFloatLE(i + 4),
      count = data.readUInt32LE(i + 8);
    const start = i + 12;
    i = start + 7 * count;
    for (let j = 0; j < count; j += 3) {
      if (data[start + 6 * count + j] !== layer) continue;
      const k = start + j * 6;
      const x = u + data.readInt16LE(k) / 100,
        n = v + data.readInt16LE(k + 2) / 100;
      const dx = u + data.readInt16LE(k + 6) / 100 - x,
        dn = v + data.readInt16LE(k + 8) / 100 - n;
      const ex = u + data.readInt16LE(k + 12) / 100 - x,
        en = v + data.readInt16LE(k + 14) / 100 - n;
      const det = dx * en - dn * ex;
      if (Math.abs(det) < 1e-8) continue;
      const id = triangles.length;
      triangles.push(x, n, dx, dn, ex, en, det, k);
      for (
        let a = Math.floor((x + Math.min(0, dx, ex)) / size);
        a <= Math.floor((x + Math.max(0, dx, ex)) / size);
        a++
      )
        for (
          let b = Math.floor((n + Math.min(0, dn, en)) / size);
          b <= Math.floor((n + Math.max(0, dn, en)) / size);
          b++
        ) {
          const cell = key(a, b);
          if (!cells.has(cell)) cells.set(cell, []);
          cells.get(cell).push(id);
        }
    }
  }
  return (x, n, expected) => {
    const ids = cells.get(key(Math.floor(x / size), Math.floor(n / size)));
    if (!ids) return;
    let closest,
      delta = Infinity;
    for (const i of ids) {
      const a = x - triangles[i],
        b = n - triangles[i + 1];
      const s =
        (a * triangles[i + 5] - b * triangles[i + 4]) / triangles[i + 6];
      if (s < 0 || s > 1) continue;
      const t =
        (b * triangles[i + 2] - a * triangles[i + 3]) / triangles[i + 6];
      if (t < 0 || s + t > 1) continue;
      const k = triangles[i + 7];
      const h =
        180.032 +
        ((1 - s - t) * data.readInt16LE(k + 4) +
          s * data.readInt16LE(k + 10) +
          t * data.readInt16LE(k + 16)) /
          100;
      if (Math.abs(h - expected) < delta) {
        closest = h;
        delta = Math.abs(h - expected);
      }
    }
    return closest;
  };
}

// A landing has to agree with every lane, not just the centre of the
// carriageway (often a median). Check the road continues beyond it.
export function evaluate(
  { axis, cross, dir, curb, offset, lanes },
  plan,
  street,
  ground,
) {
  const [length, shift, scale, lift = 0, median = 0] = plan;
  const issues = [];
  let worst = 0;
  for (let j = 0; j < lanes; j++) {
    const f = (2 * j + 1) / lanes - 1;
    const lane = axis
      .clone()
      .addScaledVector(
        cross,
        offset + shift + f * curb * scale + Math.sign(f) * median,
      );
    const p = lane.clone().addScaledVector(dir, length);
    const h = ground(p);
    const grade = Math.abs(h - axis.y - lift) / length;
    const problem = [];
    if (grade > 0.14) problem.push("grade");
    for (const ahead of [0, 1]) {
      const q = p.clone().addScaledVector(dir, ahead),
        g = ground(q);
      const z = street(q.x, -q.z, g);
      if (z === undefined || Math.abs(z - g) > 0.12) problem.push("pavement");
      else if (Math.abs(z - h) > 0.19) problem.push("step");
    }
    const start = axis.clone().addScaledVector(cross, offset + f * curb);
    start.y += lift;
    p.y = h;
    for (let k = 1; k < length; k++) {
      const q = start.clone().lerp(p, k / length);
      const dz = ground(q) - q.y;
      if (dz > 0.15 || dz < -1.6) {
        problem.push("bank");
        break;
      }
    }
    if (problem.length) issues.push([j, ...new Set(problem)]);
    worst = Math.max(worst, grade);
  }
  return { issues, worst };
}

export const standard = [6, 0, 1, 0];
export function fit(end, street, ground) {
  const initial = evaluate(end, standard, street, ground);
  if (!initial.issues.length) return standard;
  let best = standard,
    score = Infinity;
  // A coarse terrain cell can fall below the adjoining bank. Raise
  // the terminal section only if the adjoining deck can take the grade.
  for (const lift of [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.25]) {
    if (
      lift &&
      Math.abs(end.neighbor.y - end.axis.y - lift) >
        end.axis.distanceTo(end.neighbor) * 0.14
    )
      continue;
    for (const length of [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) {
      for (const shift of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
        for (const median of end.divided ? [0, 1.5, 2, 2.5, 3] : [0])
          for (const scale of end.divided
            ? [1, 0.95, 0.9, 0.85, 0.8]
            : [1, 0.95, 1.05, 0.9, 1.1]) {
            // Bound lateral movement on either edge. Leave a fork for review
            // rather than jumping into a parallel street.
            const travel =
              Math.abs(shift) +
              Math.max(median, Math.abs(median + end.curb * (scale - 1)));
            if (travel > length * 0.2 || (end.lanes === 1 && scale !== 1))
              continue;
            const cost = Math.abs(length - 6) + travel * 4 + lift * 10;
            if (cost >= score) continue;
            const { issues, worst } = evaluate(
              end,
              [length, shift, scale, lift, median],
              street,
              ground,
            );
            if (issues.length || worst > 0.14) continue;
            if (cost + worst * 10 < score) {
              score = cost + worst * 10;
              best = [length, shift, scale, lift, median];
            }
          }
      }
    }
  }
  return best;
}
