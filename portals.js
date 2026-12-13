import access from "./wilsonova-access.json" with { type: "json" };
import * as T from "three";

// Offsets from the running line at 12 m intervals, following the two
// neighbouring pairs of survey tracks as they curve away from the station.
const pairs = [
  [
    -39.4, -40.1, -40.9, -41.55, -41.85, -41.85, -41.65, -41.8, -42.1, -42.25,
    -42.5,
  ],
  [
    -23.4, -24.15, -25.1, -25.75, -26.05, -26.2, -26.3, -26.5, -26.75, -26.95,
    -27.3,
  ],
];

export function northPortals(P, beam, mesh, street) {
  const front = 480,
    radius = 5.1,
    spring = 3.12,
    top = 10.05;
  const at = (x, y, d = 0) => P(front + d, x, y);
  const faces = [],
    uv = [],
    inside = [],
    shade = [],
    haze = [];
  const dark = new T.MeshBasicMaterial({
    color: 0x08090c,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  function quad(list, a, b, c, d) {
    list.push(a, b, c, a, c, d);
  }
  function wall(x, y, X, Y) {
    quad(faces, at(x, y), at(X, Y), at(X, top), at(x, top));
    for (const [u, v] of [
      [x, y],
      [X, Y],
      [X, top],
      [x, y],
      [X, top],
      [x, top],
    ])
      uv.push(u / 8, v / 4);
  }
  const centres = [pairs[0][0], pairs[1][0], -2.05];
  let left = -66;
  for (const x of centres) {
    wall(left, -1, x - radius, -1);
    left = x + radius;
    const arc = (i, r = radius, d = 0, c = x) =>
      at(
        c + r * Math.cos((i * Math.PI) / 14),
        spring + r * Math.sin((i * Math.PI) / 14),
        d,
      );
    for (let i = 0; i < 14; i++) {
      const angle = (i * Math.PI) / 14,
        next = ((i + 1) * Math.PI) / 14;
      wall(
        x + radius * Math.cos(next),
        spring + radius * Math.sin(next),
        x + radius * Math.cos(angle),
        spring + radius * Math.sin(angle),
      );
      beam(
        arc(i, 5.55, -0.25),
        arc(i + 1, 5.55, -0.25),
        1.1,
        0.94,
        [0xaa9e89, 0xb4a792, 0x9f9584][i % 3],
      );
    }
    for (const f of [-1, 1]) {
      const a = x + 5.55 * f;
      beam(at(a, -0.6, -0.25), at(a, spring, -0.25), 1.1, 0.94, 0x9a8f7e);
      beam(
        at(a - 0.65, spring, -0.25),
        at(a + 0.65, spring, -0.25),
        1.3,
        0.32,
        0xc0b29c,
      );
    }
    // The two side bores recede into darkness beyond the visible bend.
    const path = pairs.find((a) => a[0] === x);
    if (!path) continue;
    function section(k) {
      const c = path[k],
        d = k * 12;
      return [
        at(c + radius, -0.45, d),
        ...Array.from({ length: 15 }, (_, i) => arc(i, radius, d, c)),
        at(c - radius, -0.45, d),
      ];
    }
    for (let k = 1; k < path.length; k++) {
      const a = section(k - 1),
        b = section(k);
      // Layer attenuation along the bore so the track bed dims with depth.
      for (let j = 1; j < b.length - 1; j++) haze.push(b[0], b[j], b[j + 1]);
      for (let i = 1; i < a.length; i++) {
        quad(inside, a[i - 1], a[i], b[i], b[i - 1]);
        for (const n of [k - 1, k - 1, k, k - 1, k, k]) {
          const v = 0.006 + 0.083 * Math.exp(-n * 0.91);
          shade.push(v, v * 0.91, v * 0.81);
        }
        if (k < 6) beam(b[i - 1], b[i], 0.26, 0.22, 0x312f2c);
      }
      for (const f of [-1, 1])
        beam(
          at(path[k - 1] + f * 2.35, 6.12, (k - 1) * 12),
          at(path[k] + f * 2.35, 6.12, k * 12),
          0.04,
          0.04,
          0x373636,
        );
    }
  }
  wall(left, -1, 9.5, -1);
  mesh(new T.BufferGeometry().setFromPoints(haze), dark, undefined, false);
  const g = new T.BufferGeometry().setFromPoints(inside);
  g.setAttribute("color", new T.Float32BufferAttribute(shade, 3));
  mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  // Staggered courses of cut stone around all three openings.
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#554f46";
  ctx.fillRect(0, 0, 1024, 512);
  for (let j = 0; j < 10; j++)
    for (let i = -1; i < 8; i++) {
      const x = i * 128 + (j % 2) * 64,
        y = j * 51.2;
      const L = 44 + 5 * Math.sin(i * 37 + j * 17);
      ctx.fillStyle = "hsl(32 11% " + L + "%)";
      ctx.fillRect(x + 1, y + 1, 126, 49);
      ctx.fillStyle = "#ada596";
      ctx.fillRect(x + 1, y + 1, 126, 2);
    }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  approachStreet(P, street, map, mesh, beam);
  const face = new T.BufferGeometry().setFromPoints(faces);
  face.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  face.computeVertexNormals();
  mesh(face, new T.MeshLambertMaterial({ map, side: T.DoubleSide }));
  for (const x of [-60, -49, -31.4, -13, 8]) {
    beam(at(x, -1, -0.28), at(x, 10, -0.28), 1.26, 1.14, 0x908676);
    beam(at(x - 1, 9.52, -0.28), at(x + 1, 9.52, -0.28), 1.62, 0.42, 0xb4a896);
  }
  beam(at(-66, 9.98), at(9.4, 9.98), 1.9, 0.55, 0xb2a895);
  for (let x = -66; x <= 9; x += 2)
    beam(at(x, 10.2), at(x, 11.38), 0.082, 0.082, 0x374649);
  for (const y of [10.74, 11.38])
    beam(at(-66, y), at(9.4, y), 0.085, 0.085, 0x374649);
}

// Use a fixed frame so the road follows its own curve, independent of the switches.
export function approachStreet(P, street, map, mesh, beam) {
  const origin = P(480),
    right = P(480, 1).sub(origin),
    downhill = new T.Vector3(-right.z, 0, right.x).normalize();
  const stone = [],
    uv = [],
    asphalt = [],
    paving = [];
  const slate = 0x465458;
  function quad(arr, a, b, c, d) {
    arr.push(a, b, c, a, c, d);
  }
  // Each cross section owns the asphalt edges and both pavement widths.
  function row(p, axis, width, left, outer) {
    const at = (x, h = 0) => {
      const q = p.clone().addScaledVector(axis, x);
      q.y += h;
      return q;
    };
    return { at, width, left, outer };
  }
  function section(d, x, y, width, left = 3, outer = 3) {
    const p = origin
      .clone()
      .addScaledVector(right, x)
      .addScaledVector(downhill, d);
    return row(p.setY(y), right, width, left, outer);
  }
  // Match the exact transverse plane of the next deck, including its skew.
  function joint([[x, n, y], [X, N]], width, walk) {
    const axis = new T.Vector3(n - N, 0, x - X).normalize();
    return row(
      new T.Vector3(x, y, -n).addScaledVector(axis, -width / 2),
      axis,
      width,
      walk,
      walk,
    );
  }
  function span(a, b, d, dividers, rail = false) {
    const line = (x, X, h, w, H, c) => beam(a.at(x, h), b.at(X, h), w, H, c);
    quad(asphalt, a.at(0), b.at(0), b.at(b.width), a.at(a.width));
    for (const f of [-1, 1]) {
      const x = f < 0 ? 0 : a.width,
        X = f < 0 ? 0 : b.width;
      const edge = x + (f < 0 ? -a.left : a.outer),
        end = X + (f < 0 ? -b.left : b.outer);
      quad(
        paving,
        a.at(x, 0.14),
        b.at(X, 0.14),
        b.at(end, 0.14),
        a.at(edge, 0.14),
      );
      line(x, X, 0.065, 0.16, 0.17, 0xcac5bb);
      line(x - f * 0.23, X - f * 0.23, 0.034, 0.12, 0.015, 0xece7d7);
      const low = origin.y - 1;
      const A = a.at(edge, 0.14),
        B = b.at(end, 0.14);
      quad(stone, A, B, B.clone().setY(low), A.clone().setY(low));
      for (const [s, h] of [
        [d, A.y],
        [d + 2, B.y],
        [d + 2, low],
        [d, A.y],
        [d + 2, low],
        [d, low],
      ])
        uv.push(s / 8, h / 4);
      if (!rail || (f > 0 && d >= 112)) continue;
      for (const h of [0.76, 1.36]) line(edge, end, h, 0.075, 0.075, slate);
      beam(a.at(edge, 0.14), a.at(edge, 1.4), 0.09, 0.09, slate);
      if (f > 0) continue;
      line(edge, end, 0.14, 0.64, 0.34, 0xb7afa0);
      if (d % 12 === 0 && d < 200) {
        beam(A.clone().setY(origin.y - 0.65), A, 0.6, 0.64, 0x897e70);
        beam(a.at(edge, -0.28), A, 0.86, 0.8, 0xa19887);
      }
      if (d % 32 === 12) {
        beam(a.at(-1.3, 0.14), a.at(-1.3, 7.2), 0.12, 0.12, slate);
        beam(a.at(-1.3, 6.8), a.at(0.5, 7.58), 0.095, 0.095, slate);
        beam(a.at(0.5, 7.58), a.at(1.65, 7.58), 0.32, 0.16, 0x424749);
        beam(a.at(0.6, 7.48), a.at(1.57, 7.48), 0.29, 0.08, 0xf5ecd1);
      }
    }
    if (d % 6 === 0 && d > 0)
      for (const x of dividers) line(x, x, 0.035, 0.15, 0.015, 0xece7d7);
  }
  // Start at the far side of the Vinohradská junction. The uphill
  // three-lane markings stop inside the junction, before the two-lane road.
  const interpolate = (d, profile) => {
    const i = profile.findIndex(([s]) => s >= d);
    if (!i) return profile[0].slice(1);
    const a = profile[i - 1],
      b = profile[i];
    return a
      .slice(1)
      .map((v, j) => T.MathUtils.lerp(v, b[j + 1], (d - a[0]) / (b[0] - a[0])));
  };
  function ramp(d) {
    const [x, y] = interpolate(d, street);
    const [width, walk] = interpolate(d, [
      [-4, 10, 3],
      [8, 7.6, 3],
      [94, 7.6, 3],
      [124, 10.05, 3],
      [140, 10.05, 3],
      [166, 13.25, 1.4],
      [212, 13.25, 1.4],
    ]);
    return section(
      d,
      d < 0 ? 12 : x,
      d < 0 ? 219.72 - d * 0.023 : y + Math.min(0.13, d * 0.01),
      width,
      3,
      walk,
    );
  }
  for (let d = -4; d < 212; d += 2) {
    const lanes = [d < 108 ? 3.8 : 3.2];
    if (d >= 120) lanes.push(6.35);
    if (d >= 162) lanes.push(9.45);
    span(ramp(d), ramp(d + 2), d, lanes, d >= 0);
  }
  // Continue three lanes onto Wilsonova. Peel off the fourth towards
  // the Opera, growing the traffic island only after the lanes separate.
  const fork = ramp(212);
  const main = [
    row(fork.at(0), right, 9.45, 3, 0),
    section(218, 45.55, 210.22, 9.45, 2.7, 0.22),
    section(222, 47.1, 210.14, 9.45, 2.45, 0.42),
    section(228, 49.65, 210.04, 9.45, 2.1, 1.395),
    section(236, 52.95, 209.98, 9.45, 1.65, 1.395),
    section(244, 55.95, 209.94, 9.45, 1.395, 1.395),
    joint(access.east, 9.45, 1.395),
  ];
  function bend(d, x, y, angle, left) {
    const axis = right
      .clone()
      .multiplyScalar(Math.cos(angle))
      .addScaledVector(downhill, -Math.sin(angle));
    const centre = section(d, x, y, 0).at(0);
    return row(centre.addScaledVector(axis, -1.9), axis, 3.8, left, 1.3);
  }
  const turn = [
    row(fork.at(9.45), right, 3.8, 0, 1.4),
    bend(218, 57.58, 210.2, 0.36, 0.19),
    bend(222, 59.7, 210.05, 0.59, 0.42),
    bend(225, 61.25, 209.92, 0.8, 1.05),
    joint(access.turn, 3.8, 1.3),
  ];
  for (const rows of [main, turn]) {
    let distance = 212;
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1],
        b = rows[i];
      const count = Math.ceil(a.at(0).distanceTo(b.at(0)) / 2);
      let prev = a;
      for (let j = 1; j <= count; j++) {
        const t = j / count;
        const next = {
          at: (x, h) => a.at(x, h).lerp(b.at(x, h), t),
          width: a.width,
          left: T.MathUtils.lerp(a.left, b.left, t),
          outer: T.MathUtils.lerp(a.outer, b.outer, t),
        };
        span(prev, next, distance, rows === main ? [3.15, 6.3] : []);
        distance += 2;
        prev = next;
      }
    }
  }
  for (const [vertices, options] of [
    [stone, { map }],
    [asphalt, { color: 0x5b5e61 }],
    [paving, { color: 0xaaa79f }],
  ]) {
    const g = new T.BufferGeometry().setFromPoints(vertices);
    if (vertices === stone)
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    mesh(g, new T.MeshLambertMaterial({ ...options, side: T.DoubleSide }));
  }
}
