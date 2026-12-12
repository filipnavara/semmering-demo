import * as T from "three";

// Cut-and-cover road tunnel. Build the exposed mouths and the first few
// metres of lining. The buried stretch is outside the railway sightlines.
export function zlichov(beam, mesh) {
  const points = [],
    colors = [],
    clearance = [];
  function panel(c, a, b, d, e) {
    const color = new T.Color(c);
    for (const p of [a, b, d, a, d, e]) {
      points.push(p);
      colors.push(color.r, color.g, color.b);
    }
  }
  function portal(x, z, h, dx, dz, count, depth, back, grade) {
    const at = (u, v, t = 0) =>
      new T.Vector3(x + dx * t + dz * u, h + v, z + dz * t - dx * u);
    const stone = 0xbeb9ac,
      cap = 0xe1e0d1,
      metal = 0x465b55;
    const width = count * 5.15;
    const top = (u) =>
      count === 2
        ? 8.45 - 1.42 * (u / width) ** 2
        : 7.3 - 0.6 * (u / width) ** 2;
    const length = count === 2 ? 17 : 15;
    const crest = (u) => at(u, count === 2 ? top(u) + 1.2 : 195.01 - h, length);
    for (let i = 0; i < count; i++) {
      const c = (2 * i + 1 - count) * 5.15;
      const arch = (u) =>
        4.8 + 1.55 * Math.sqrt(Math.max(0, 1 - (u / 4.7) ** 2));
      for (let j = 0; j < 20; j++) {
        const u = (j - 10) * 0.47,
          v = u + 0.47,
          a = c + u,
          b = c + v;
        panel(
          stone,
          at(a, arch(u)),
          at(b, arch(v)),
          at(b, top(b)),
          at(a, top(a)),
        );
        panel(
          0x47443c,
          at(a, arch(u)),
          at(b, arch(v)),
          at(b, arch(v), depth),
          at(a, arch(u), depth),
        );
        panel(
          0x09090b,
          at(a, -0.3, depth),
          at(b, -0.3, depth),
          at(b, arch(v) + 0.08, depth),
          at(a, arch(u) + 0.08, depth),
        );
      }
      for (const s of [-1, 1]) {
        const u = c + s * 4.7,
          v = c + s * 5.15;
        panel(stone, at(u, -0.6), at(v, -0.6), at(v, top(v)), at(u, top(u)));
        panel(
          0x736962,
          at(u, -0.6),
          at(u, 4.8),
          at(u, 4.8, depth),
          at(u, -0.6, depth),
        );
        for (const t of [0.72, depth * 0.7])
          beam(
            at(c + s * 2.35, 5.73, t),
            at(c + s * 2.35, 5.73, t + 0.58),
            0.25,
            0.09,
            0xffdc91,
          );
        const stripe = c + s * 3.8;
        beam(at(stripe, 0.05, depth), at(stripe, 0.05), 0.13, 0.027, 0xe2decd);
      }
      panel(
        0x404044,
        at(c - 4.7, 0),
        at(c + 4.7, 0),
        at(c + 4.7, 0, depth),
        at(c - 4.7, 0, depth),
      );
      beam(at(c, 0.04, 0), at(c, 0.04, 1.9), 0.15, 0.03, 0xeeeecc);
      beam(at(c - 4.7, 4.81, 0.35), at(c + 4.7, 4.81, 0.35), 0.12, 0.15, metal);
    }
    if (count === 2)
      beam(
        at(0, 0.37, 0),
        at(0, 0.37 + grade * back, -back),
        0.46,
        0.86,
        stone,
      );
    for (let j = 0; j < 24; j++) {
      const u = width * (j / 12 - 1),
        v = width * ((j + 1) / 12 - 1);
      panel(0x849351, at(u, top(u)), at(v, top(v)), crest(v), crest(u));
      beam(at(u, top(u)), at(v, top(v)), 0.58, 0.41, cap);
    }
    for (const f of [-1, 1]) {
      const u = f * width;
      panel(stone, at(u, -1, length), crest(u), at(u, top(u)), at(u, -1));
      panel(
        stone,
        at(u, -1),
        at(u, top(u)),
        at(u, 4.3, -back),
        at(u, -1, -back),
      );
      beam(at(u, top(u)), at(u, 4.3, -back), 0.45, 0.28, cap);
      beam(at(u, top(u) + 0.85), at(u, 5.15, -back), 0.08, 0.08, metal);
      for (let k = 0; k < back; k += 2) {
        const y = T.MathUtils.lerp(top(u), 4.3, k / back);
        beam(at(u, y, -k), at(u, y + 0.87, -k), 0.085, 0.085, metal);
      }
    }
    for (let t = -back; t <= 13; t += 3)
      for (let u = -width; u <= width; u += 3)
        clearance.push(at(u, 4, t).toArray());
  }
  // Dobříšská approach and staggered southern mouths at the slip road.
  portal(-4125.7, 1044, 192.65, 0.093, 0.9957, 2, 3.8, 27, 0.041);
  portal(-4017.6, 1238.3, 188.45, -0.58, -0.8146, 1, 3.4, 9, 0.02);
  portal(-4014.2, 1221.9, 187.84, -0.59, -0.8074, 1, 3.1, 10, 0.034);
  const g = new T.BufferGeometry().setFromPoints(points);
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  mesh(
    g,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  return clearance;
}
