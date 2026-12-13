import * as T from "three";

const up = new T.Vector3(0, 1, 0);
const key = (p) => [p.x, p.z].join();
const right = (direction) => direction.clone().cross(up).normalize();

// Outgoing directions matter: two branches leave the same side of a
// turnout, while a diamond crossing has two independent through tracks.
export function junctions(lines, beam, route) {
  const nodes = new Map();
  const ends = new Map();
  for (const line of lines) {
    const length = [0];
    for (let i = 1; i < line.length; i++)
      length.push(length[i - 1] + line[i].distanceTo(line[i - 1]));
    const total = length.at(-1);
    const pair = [];
    for (const reverse of [false, true]) {
      const points = reverse ? [...line].reverse() : line;
      const chain = reverse ? length.map((v) => total - v).reverse() : length;
      const p = points[0],
        dir = points[1].clone().sub(p).normalize();
      const edge = { points, p, dir, chain, total };
      pair.push(edge);
      if (!nodes.has(key(p))) nodes.set(key(p), []);
      nodes.get(key(p)).push(edge);
    }
    ends.set(line, pair);
  }
  for (const edges of nodes.values()) {
    const { p, dir } = edges[0];
    if (edges.length === 1) {
      // Only mark the ends of sidings, never a clipped through line.
      if (
        edges[0].total < 4 ||
        !route.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 630 ** 2)
      )
        continue;
      const across = right(dir);
      const at = (x, y, d) =>
        p
          .clone()
          .addScaledVector(across, x)
          .addScaledVector(up, y)
          .addScaledVector(dir, d);
      for (const f of [-1, 1]) {
        beam(
          at(f * 0.755, 0.4, 0.35),
          at(f * 0.755, 1.35, 1.6),
          0.14,
          0.16,
          0x443832,
        );
        beam(
          at(f * 0.755, 0.4, 2.4),
          at(f * 0.755, 1.35, 1.6),
          0.14,
          0.16,
          0x443832,
        );
        beam(
          at(f * 0.84, 1.56, 1.6),
          at(f * 0.52, 1.56, 1.6),
          0.18,
          0.09,
          0xf5ecdc,
        );
      }
      beam(at(-1, 1.32, 1.6), at(1, 1.32, 1.6), 0.25, 0.33, 0xa32a20);
      continue;
    }
    // A single cross section at the node prevents daylight between
    // adjacent rail heads even if the survey changed its sampling interval.
    const axis = new T.Vector3();
    for (const e of edges)
      axis.addScaledVector(e.dir, e.dir.dot(dir) < 0 ? -1 : 1);
    const common = right(axis);
    for (const e of edges)
      e.normal = common.clone().multiplyScalar(e.dir.dot(dir) < 0 ? -1 : 1);
    if (edges.length !== 3) continue;
    const pair = edges.filter((a) =>
      edges.some((b) => a !== b && a.dir.dot(b.dir) > 0.94),
    );
    if (pair.length !== 2) continue;
    const [main, fork] = pair;
    const end = Math.min(main.total, fork.total, 42);
    const normal = main.normal;
    let prev = 0;
    for (let s = 0.5; s <= end; s += 0.5) {
      const diff = sample(fork, s).sub(sample(main, s)).dot(normal);
      if (Math.abs(diff) > 1.51 && Math.abs(prev) <= 1.51) {
        // Guard rails flare away at the ends. One on each outer rail,
        // opposite the place where the two inner rail heads cross.
        for (const e of pair) {
          const side = (e === main ? -1 : 1) * Math.sign(diff);
          let last;
          for (const d of [-2.4, -1.7, 1.7, 2.4]) {
            const t = Math.max(0, Math.min(e.total, s + d));
            const point = sample(e, t).addScaledVector(
              normal,
              side * (Math.abs(d) > 2 ? 0.53 : 0.63),
            );
            point.y += 0.389;
            if (last) beam(last, point, 0.072, 0.113, 0x66544a);
            last = point;
          }
        }
      }
      prev = diff;
      if (Math.abs(diff) > 2.65) break;
    }
    main.peer = fork;
    fork.peer = main;
    fork.diverging = true;
    const box = p
      .clone()
      .addScaledVector(normal, prev > 0 ? -1.72 : 1.72)
      .addScaledVector(up, 0.31);
    for (const along of [-0.22, 0.22]) {
      const rod = p
        .clone()
        .addScaledVector(main.dir, along)
        .addScaledVector(up, 0.305);
      beam(
        rod.clone().addScaledVector(normal, prev > 0 ? 0.67 : -0.67),
        box.clone().addScaledVector(main.dir, along),
        0.077,
        0.058,
        0x777a76,
      );
    }
    beam(
      box.clone().addScaledVector(main.dir, -0.48),
      box.clone().addScaledVector(main.dir, 0.48),
      0.43,
      0.34,
      0x3e4543,
    );
    beam(
      box.clone().addScaledVector(up, 0.18),
      box.clone().addScaledVector(up, 0.23),
      0.4,
      0.48,
      0xb7a164,
    );
  }
  return ends;
}

function sample(edge, s) {
  let i = 1;
  while (i < edge.chain.length - 1 && edge.chain[i] < s) i++;
  const length = edge.chain[i] - edge.chain[i - 1];
  return edge.points[i - 1]
    .clone()
    .lerp(edge.points[i], length ? (s - edge.chain[i - 1]) / length : 0);
}

// A single long timber supports both sets of rails until they separate.
export function tieRange(pair, s, p, normal) {
  let left = -1.29,
    right = 1.29;
  for (let i = 0; i < 2; i++) {
    const e = pair[i],
      t = i ? e.total - s : s;
    if (!e.peer || t > 42 || t > e.peer.total) continue;
    const delta = sample(e.peer, t).sub(p).dot(normal);
    if (Math.abs(delta) > 2.64) continue;
    if (e.diverging) return null;
    left += Math.min(0, delta);
    right += Math.max(0, delta);
  }
  return [left, right];
}
