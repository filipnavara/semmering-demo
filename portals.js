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
function approachStreet(P, street, map, mesh, beam) {
  const origin = P(480),
    right = P(480, 1).sub(origin);
  const downhill = new T.Vector3(-right.z, 0, right.x).normalize();
  const stone = [],
    uv = [],
    slate = 0x465458;
  const asphalt = [],
    paving = [];
  function section(d) {
    const i = Math.max(
      1,
      street.findIndex((row) => row[0] >= d),
    );
    const [s, x, y] = street[i - 1],
      [t, X, Y] = street[i];
    const u = (d - s) / (t - s);
    const p = origin
      .clone()
      .addScaledVector(right, x + (X - x) * u)
      .addScaledVector(downhill, d);
    p.y = y + (Y - y) * u;
    return (offset, h = 0) => {
      const a = p.clone().addScaledVector(right, offset);
      a.y += h;
      return a;
    };
  }
  function quad(arr, a, b, c, d) {
    arr.push(a, b, c, a, c, d);
  }
  for (let d = street[0][0]; d < street.at(-1)[0]; d += 2) {
    const a = section(d),
      b = section(d + 2);
    const line = (x, h, w, H, c) => beam(a(x, h), b(x, h), w, H, c);
    quad(asphalt, a(0), b(0), b(9.4), a(9.4));
    for (const [x, X] of [
      [-3, 0],
      [9.4, 12.4],
    ]) {
      quad(paving, a(x, 0.14), b(x, 0.14), b(X, 0.14), a(X, 0.14));
    }
    for (const x of [0, 9.4]) line(x, 0.065, 0.22, 0.19, 0xcac5bb);
    for (const x of [0.36, 9.04]) line(x, 0.014, 0.1, 0.015, 0xece7d7);
    if (d % 6 === 0) line(4.7, 0.015, 0.135, 0.015, 0xece7d7);
    for (const x of [-3, 12.4]) {
      const low = origin.y - 1;
      const A = a(x, 0.14),
        B = b(x, 0.14);
      const C = B.clone().setY(low),
        D = A.clone().setY(low);
      quad(stone, A, B, C, D);
      for (const [s, h] of [
        [d, A.y],
        [d + 2, B.y],
        [d + 2, low],
        [d, A.y],
        [d + 2, low],
        [d, low],
      ])
        uv.push(s / 8, h / 4);
    }
    if (d === street[0][0] || d + 2 === street.at(-1)[0]) {
      const end = d < 0 ? a : b;
      quad(
        paving,
        end(-3, 0.14),
        end(12.4, 0.14),
        end(12.4, -1.5),
        end(-3, -1.5),
      );
    }
    if (d < 0) continue;
    if (d < 112) {
      for (const h of [0.72, 1.22]) line(12.24, h, 0.066, 0.066, slate);
      beam(a(12.24, 0.14), a(12.24, 1.26), 0.077, 0.077, slate);
    }
    line(-3, 0.14, 0.64, 0.34, 0xb7afa0);
    for (const y of [0.76, 1.36]) line(-3, y, 0.075, 0.075, slate);
    beam(a(-3, 0.25), a(-3, 1.4), 0.09, 0.09, slate);
    if (d % 12 === 0 && d < 200) {
      const foot = a(-3.1).setY(origin.y - 0.65);
      beam(foot, a(-3.1, 0.03), 0.6, 0.64, 0x897e70);
      beam(a(-3.1, -0.28), a(-3.1, 0.16), 0.86, 0.8, 0xa19887);
    }
    if (d % 32 === 12) {
      beam(a(-1.3, 0.14), a(-1.3, 7.2), 0.12, 0.12, slate);
      beam(a(-1.3, 6.8), a(0.5, 7.58), 0.095, 0.095, slate);
      beam(a(0.5, 7.58), a(1.65, 7.58), 0.32, 0.16, 0x424749);
      beam(a(0.6, 7.48), a(1.57, 7.48), 0.29, 0.08, 0xf5ecd1);
    }
  }
  for (const [vertices, options] of [
    [stone, { map }],
    [asphalt, { color: 0x57595b }],
    [paving, { color: 0xaaa79f }],
  ]) {
    const g = new T.BufferGeometry().setFromPoints(vertices);
    if (vertices === stone)
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    mesh(g, new T.MeshLambertMaterial({ ...options, side: T.DoubleSide }));
  }
}
