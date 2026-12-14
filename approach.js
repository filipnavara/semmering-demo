import { riverBridge } from "./river.js";
import { northPortals } from "./portals.js";
import { lining as liningMaterial } from "./scenery.js";
import * as T from "three";

// Distances here run from the centre of the departure platform.
export function buildApproach({
  lamps,
  scene,
  station,
  rails,
  street,
  prefix,
  at,
  pos,
  beam,
  strip,
  sign,
  mesh,
  plaster,
}) {
  const P = (d, x = 0, y = 0) => pos(d - prefix, x, y);
  const run = (a, b, ...rest) => strip(a - prefix, b - prefix, ...rest);
  const span = (d, x, y, X, Y, w, h, c) =>
    beam(P(d, x, y), P(d, X, Y), w, h, c);
  station.position.set(-2169.009, 209.9, -2617.414);
  station.rotation.y = (-114.8992 * Math.PI) / 180;
  scene.add(station);
  const iron = 0x33474b,
    green = 0x396259,
    cream = 0xe6dfc7;
  // Glazing that mirrors the sky. Reflection, not tint, is what makes it
  // read as glass from below.
  const pane = new T.MeshStandardMaterial({
    color: 0xeef4f6,
    metalness: 0.7,
    roughness: 0.18,
    opacity: 0.14,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  });
  function sheet(a, b, c, d, material) {
    const g = new T.BufferGeometry().setFromPoints([a, b, c, a, c, d]);
    g.computeVertexNormals();
    mesh(g, material, scene, false);
  }
  // Twin glazed barrel vaults with steel lattice ribs.
  for (const centre of [-9.6, 23.4]) {
    const arch = (d, i, r = 16.5) =>
      P(
        d,
        centre + r * Math.cos((i * Math.PI) / 16),
        8.6 + r * 0.72 * Math.sin((i * Math.PI) / 16),
      );
    for (let i = 0; i < 16; i++) {
      const cover =
        i === 0 || i === 15
          ? new T.MeshLambertMaterial({ color: 0x627779, side: T.DoubleSide })
          : pane;
      sheet(
        arch(-98, i),
        arch(110, i),
        arch(110, i + 1),
        arch(-98, i + 1),
        cover,
      );
      beam(arch(-98, i), arch(110, i), 0.15, 0.22, green);
    }
    for (let d = -98; d <= 110; d += 13) {
      for (const f of [-1, 1]) {
        const x = centre + f * 16.5;
        span(d, x, 0.4, x, 8.7, 0.42, 0.42, green);
        span(d, x, 5, x - f * 3.4, 8.6, 0.18, 0.2, green);
        span(d, x - 0.35, 1, x - 0.35, 2.4, 0.34, 0.58, cream);
      }
      span(d, centre - 16.5, 8.5, centre + 16.5, 8.5, 0.18, 0.19, green);
      for (let i = 0; i < 16; i++) {
        beam(arch(d, i), arch(d, i + 1), 0.26, 0.3, green);
        beam(arch(d, i, 15.4), arch(d, i + 1, 15.4), 0.15, 0.18, iron);
        beam(arch(d, i, 15.4), arch(d, i + 1), 0.12, 0.12, green);
        beam(arch(d, i, 15.4), arch(d, i), 0.09, 0.09, iron);
        if (i % 4 === 0)
          span(
            d,
            centre + 16.5 * Math.cos((i * Math.PI) / 16),
            8.5,
            centre + 16.5 * Math.cos((i * Math.PI) / 16),
            8.6 + 11.88 * Math.sin((i * Math.PI) / 16),
            0.08,
            0.08,
            iron,
          );
      }
    }
  }
  for (const x of [-13, 7.15, 25.9]) {
    for (let d = -150; d < 150; d += 10) {
      run(d, d + 10, x, 0.2, x === 25.9 ? 8.2 : 9.95, 1.42, 0xb8b4a9);
      for (const f of [-1, 1])
        run(
          d,
          d + 10,
          x + f * (x === 25.9 ? 3.7 : 4.45),
          0.926,
          0.16,
          0.03,
          0xffcb43,
        );
    }
    for (const d of [-66, -19, 23, 71, 128])
      sign("Praha hl. n.", d - prefix, x - 1.6);
    for (let d = -81; d < 150; d += 25) {
      run(d, d + 3, x + 1.6, 1.38, 0.64, 0.19, 0x966340);
      run(d, d + 3, x + 1.86, 1.66, 0.1, 0.59, 0x966340);
      for (const a of [d + 0.4, d + 2.6])
        span(a, x + 1.6, 0.84, x + 1.6, 1.38, 0.14, 0.4, iron);
    }
  }
  for (let d = -150; d < 4550; d += 5) {
    if (d < 484 || d > 1630) run(d, d + 5, 0, -0.55, 4.35, 1.05, 0x80776c);
    if (
      d < 159 ||
      (d >= 439 && d < 1690) ||
      (d >= 3370 && d < 4050) ||
      (d >= 4450 && d < 4510)
    )
      run(d, d + 5, 0, 6.12, 0.03, 0.03, 0x41392e);
  }
  // The Vinohrady bore, with a second track and small maintenance lights.
  const shell = liningMaterial(0x615d58, plaster);
  // Four times a white surface: bright enough to read as a source.
  const glow = new T.MeshBasicMaterial({
    color: new T.Color(0xffe6ac).multiplyScalar(4),
  });
  const lining = [],
    chainage = [];
  const ring = (d, i, r = 5.1) =>
    P(
      d,
      -2.05 + r * Math.cos((i * Math.PI) / 14),
      3.12 + r * Math.sin((i * Math.PI) / 14),
    );
  for (let d = 480; d < 1632; d += 6) {
    run(d, d + 6, -2, -0.12, 10.6, 0.38, 0x474440);
    for (const x of [-7.15, 3.05]) {
      run(d, d + 6, x, 1.46, 0.32, 3.5, 0x655f59);
      run(d, d + 6, x + (x > 0 ? -0.24 : 0.24), 1.37, 0.14, 0.15, iron);
    }
    for (let i = 0; i < 14; i++) {
      const a = ring(d, i),
        b = ring(d, i + 1),
        c = ring(d + 6, i + 1),
        e = ring(d + 6, i);
      lining.push(a, b, c, a, c, e);
      const u = i / 14,
        v = (i + 1) / 14;
      for (const pair of [
        [u, d],
        [v, d],
        [v, d + 6],
        [u, d],
        [v, d + 6],
        [u, d + 6],
      ])
        chainage.push(...pair);
      if (d % 24 === 0 || d === 1626)
        beam(ring(d, i, 5), ring(d, i + 1, 5), 0.3, 0.19, 0x443f3b);
    }
    if (d % 24 === 0) {
      const lamp = mesh(
        new T.BoxGeometry(0.14, 0.17, 1.24),
        glow,
        scene,
        false,
      );
      lamp.position.copy(P(d, 2.72, 2.83));
      lamp.lookAt(P(d + 1, 2.72, 2.83));
    }
  }
  const bore = new T.BufferGeometry().setFromPoints(lining);
  bore.setAttribute("chainage", new T.Float32BufferAttribute(chainage, 2));
  bore.computeVertexNormals();
  mesh(bore, shell);
  northPortals(P, beam, mesh, street);
  {
    const d = 1632;
    for (const f of [-1, 1]) {
      const x = -2.05 + f * 10;
      run(d - 1, d + 1, x, 4.7, 9.9, 10.6, 0x897a6b);
      run(d - 1.2, d + 1.2, x, 10, 10.2, 0.6, 0xaea494);
      for (let k = 0; k < 11; k++)
        span(d, x - 4.9, k, x + 4.9, k, 2.1, 0.055, 0x5c5148);
    }
    for (let i = 0; i < 14; i++) {
      const a = ring(d, i, 5.12),
        b = ring(d, i + 1, 5.12);
      const cap = new T.MeshLambertMaterial({
        color: 0x817566,
        side: T.DoubleSide,
      });
      sheet(
        a,
        b,
        P(d, -2.05 + 5.12 * Math.cos(((i + 1) * Math.PI) / 14), 10),
        P(d, -2.05 + 5.12 * Math.cos((i * Math.PI) / 14), 10),
        cap,
      );
    }
    span(d, -17, 10, 13, 10, 2.1, 0.56, 0xa59986);
    for (let i = 0; i < 14; i++)
      beam(ring(d, i, 5.55), ring(d, i + 1, 5.55), 1.42, 1.05, 0x968777);
    for (const x of [-8, 4]) span(d, x, -1, x, 5, 1.45, 2, 0x958977);
  }
  const headlight = new T.PointLight(0xffe0b0, 0, 48, 1.48);
  scene.add(headlight);
  riverBridge(P, rails, beam, mesh, iron, lamps);
  return { headlight };
}
