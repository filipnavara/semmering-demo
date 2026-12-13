import * as T from "three";
import barrandov from "./barrandov.json" with { type: "json" };
import liben from "./liben.json" with { type: "json" };

function tramway(profile, piers, railing) {
  // Five-metre sections, including half the surveyed track separation.
  const axis = profile.map(([x, y, z]) => new T.Vector3(x, y, z));
  const sides = axis.map((_, i) =>
    axis[Math.min(i + 1, axis.length - 1)]
      .clone()
      .sub(axis[Math.max(0, i - 1)])
      .cross(new T.Vector3(0, 1, 0))
      .normalize(),
  );
  function at(i, x, h) {
    const v = axis[i].clone().addScaledVector(sides[i], x);
    v.y += h;
    return v;
  }
  const clearance = [-3, 0, 3].map((x) =>
    axis.map((_, i) => at(i, x, -3).toArray()),
  );

  function build(beam, mesh, elevation) {
    // Continuous longitudinal faces share the same cross-section at each bend.
    const vertices = [],
      colors = [];
    function band(a, b, from, to, color) {
      const c = new T.Color(color);
      for (let i = from; i < to; i++) {
        const p = at(i, ...a),
          q = at(i, ...b),
          r = at(i + 1, ...a),
          s = at(i + 1, ...b);
        for (const v of [p, r, q, q, r, s]) {
          vertices.push(v.x, v.y, v.z);
          colors.push(c.r, c.g, c.b);
        }
      }
    }
    const end = axis.length - 1;
    band([-5.8, 0], [5.8, 0], 0, end, 0xbeb9ad);
    band([-3.55, 0.02], [3.55, 0.02], 0, end, 0x736d65);
    band([3, -2.15], [-3, -2.15], 0, end, 0x837f76);
    for (const sign of [-1, 1]) {
      const edge = (x, h) => [sign * x, h];
      band(edge(5.8, 0), edge(5.8, -0.52), 0, end, 0xd4cfc1);
      band(edge(5.8, -0.52), edge(3.55, -0.86), 0, end, 0x98948c);
      band(edge(3.55, -0.86), edge(3, -2.15), 0, end, 0xb1ada4);
      for (let i = 0; i < end; i++) {
        const run = (x, h, w, t, c) =>
          beam(at(i, x, h), at(i + 1, x, h), w, t, c);
        const track = (j, x, h) => at(j, sign * profile[j][3] + x, h);
        for (const x of [-0.755, 0.755]) {
          beam(
            track(i, x, 0.095),
            track(i + 1, x, 0.095),
            0.18,
            0.15,
            0x413730,
          );
          beam(
            track(i, x, 0.185),
            track(i + 1, x, 0.185),
            0.083,
            0.04,
            0xc0c4c6,
          );
        }
        for (let k = 0; k < 7; k++) {
          const sleeper = (x) =>
            track(i, x, 0.059).lerp(track(i + 1, x, 0.059), k / 7);
          beam(sleeper(-1.23), sleeper(1.23), 0.24, 0.073, 0xaaa497);
        }
        if (railing(i)) {
          run(sign * 5.58, 0.15, 0.44, 0.3, 0xddd8ca);
          for (const h of [0.72, 1.4])
            run(sign * 5.58, h, 0.085, 0.085, 0x34565b);
          beam(
            at(i, sign * 5.58, 0.3),
            at(i, sign * 5.58, 1.42),
            0.095,
            0.095,
            0x34565b,
          );
        }
        run(sign * 1.6, 5.75, 0.038, 0.038, 0x383836);
        if (i % 6 === 2) {
          beam(
            at(i, sign * 4.1, 0),
            at(i, sign * 4.1, 6.65),
            0.18,
            0.18,
            0x485858,
          );
          beam(
            at(i, sign * 4.1, 6.23),
            at(i, sign * 0.95, 5.8),
            0.085,
            0.085,
            0x485858,
          );
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    mesh(
      geo,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    for (const i of piers) {
      const bottom =
        Math.min(...[-3, 0, 3].map((x) => elevation(at(i, x, 0)))) - 4;
      const depth = axis[i].y - bottom;
      const cross = (width, thickness, h, center, color) =>
        beam(
          at(i, -width / 2, center),
          at(i, width / 2, center),
          thickness,
          h,
          color,
        );
      cross(4.6, 2.4, depth - 2, -depth / 2 - 1, 0xb6b1a6);
      cross(6.6, 2.9, 1.1, -2.65, 0xa5a095);
      cross(5.6, 2.55, 0.7, -3.48, 0xbdb9ad);
    }
  }

  return { build, clearance };
}
const bridges = [
  // Barrandov pier centres in metres. Leave the road and railway clear.
  tramway(
    barrandov,
    [
      95, 130, 165, 200, 235, 270, 305, 340, 380, 415, 450, 485, 525, 560, 595,
      715, 750, 785, 820, 855, 890, 925, 960, 995, 1025,
    ].map((s) => s / 5),
    (i) => (i >= 16 && i < 122) || (i >= 140 && i < 207),
  ),
  // Libeň, IPR 1000521. Supports sit at the surveyed span joints.
  tramway(
    liben,
    [2, 9, 16, 23, 30, 38, 46, 55, 63, 72, 80, 88, 96],
    () => true,
  ),
];
export const tramClearance = bridges.flatMap((b) => b.clearance);
export function tramBridges(beam, mesh, elevation) {
  for (const bridge of bridges) bridge.build(beam, mesh, elevation);
}
