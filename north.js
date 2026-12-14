import * as T from "three";
import { lining as liningMaterial } from "./scenery.js";

// Chainage from the middle of the Vysočany island platform, in metres.
export function northApproach({
  pos,
  smichov,
  central,
  beam,
  mesh,
  lamps,
  sign,
  onTrack,
  tracks,
  plaster,
}) {
  const P = (d, x = 0, h = 0) => pos(d - smichov, x, h);
  const run = (a, b, x, y, w, h, c) => beam(P(a, x, y), P(b, x, y), w, h, c);
  const across = (d, x, y, X, Y, w, h, c) =>
    beam(P(d, x, y), P(d, X, Y), w, h, c);
  const iron = 0x465659,
    steel = 0xc4cccc,
    concrete = 0xb3ada2,
    wire = 0x403b36;
  // Vysočany's paired island roofs have a recessed central service strip.
  for (const x of [7, -11.8]) {
    for (let d = -128; d < 144; d += 4) {
      run(d, d + 4, x, 0.18, 8.85, 1.46, 0xbfb8ab);
      for (const f of [-1, 1]) {
        run(d, d + 4, x + 4.25 * f, 0.925, 0.25, 0.032, 0xf5bd38);
        run(d, d + 4, x + 3.75 * f, 0.922, 0.37, 0.025, 0xe9e3ce);
      }
    }
    for (let d = -96; d <= 96; d += 12) {
      for (const f of [-1, 1]) {
        const u = x + 2.55 * f;
        across(d, u, 0.9, u, 5.25, 0.18, 0.18, steel);
        across(d, x, 5.04, x + 4.2 * f, 5.64, 0.18, 0.17, steel);
        if (d < 96) {
          for (let j = 0; j < 5; j++)
            run(
              d,
              d + 12,
              x + f * (0.65 + j * 0.79),
              5.24 + j * 0.111,
              0.82,
              0.16,
              j === 0 ? 0x6091ae : 0x91a1ab,
            );
          run(d, d + 12, x + 4.18 * f, 5.68, 0.14, 0.29, steel);
        }
      }
      if (d === 96) break;
      run(d, d + 12, x, 5.06, 1.05, 0.44, 0xd4dad6);
      lamps.push([P(d + 6, x, 4.81), P(d + 6, x, 0.94), 8]);
      if (d % 24 === 0) {
        run(d + 2, d + 5, x, 1.4, 0.95, 0.16, 0x684d38);
        run(d + 2, d + 5, x, 1.73, 0.14, 0.67, iron);
        for (const a of [d + 2.35, d + 4.65])
          run(a, a + 0.19, x, 1.15, 0.85, 0.53, iron);
      }
    }
    for (const d of [-113, -60, -12, 36, 84, 119])
      sign("Praha-Vysočany", d - smichov, x - 1.6);
    for (const d of [-120, 108, 132]) {
      across(d, x, 1, x, 6.6, 0.15, 0.15, iron);
      across(d, x - 1, 6.57, x + 1, 6.57, 0.35, 0.15, steel);
      lamps.push([P(d, x, 6.4), P(d, x, 0.94), 8]);
    }
  }
  // Catenary supports straddle the two running lines. In the yards the
  // contact wire hangs from wider portals across the fan of tracks.
  for (let d = -136; d < central - 150; d += 4) {
    run(d, d + 4, 0, 6.12, 0.032, 0.035, wire);
    if (d >= 3780 && d <= 5150) continue;
    run(d, d + 4, 0, 6.89, 0.038, 0.045, wire);
    if (d % 12 === 0) across(d, 0, 6.12, 0, 6.89, 0.025, 0.025, wire);
    if (d % 48 !== 0) continue;
    const [a, b] =
      d < 340
        ? [-11.8, 7]
        : d < 1170
          ? [-8, 10]
          : d < 1970
            ? [-3, 7.5]
            : d < 3500
              ? [-5.7, 7.8]
              : d < 5150
                ? [-7.1, 3.8]
                : d < 5600
                  ? [-7.2, 12.6]
                  : [-17, 18];
    const clear = (x) => {
      for (; ; x += Math.sign(x) * 0.5) {
        const pole = P(d, x);
        if (!onTrack(pole.x, pole.y, pole.z, 0)) return x;
      }
    };
    const left = clear(a),
      right = clear(b);
    for (const x of [left, right]) {
      across(d, x, -0.4, x, 8.18, 0.19, 0.23, iron);
      across(d, x, 6.7, x * 0.75, 7.82, 0.095, 0.095, iron);
    }
    across(d, left, 7.84, right, 7.84, 0.22, 0.21, iron);
    across(d, 0, 6.85, 0, 7.85, 0.13, 0.13, wire);
  }
  // Concrete railway decks over Čuprova, Rokytka, Sokolovská and Žižkov.
  function viaduct(from, to, left, right, piers) {
    // The Žižkov deck flares towards the ladder of switches at the station.
    const bounds = (d) => [typeof left === "function" ? left(d) : left, right];

    for (let d = from; d < to; d += 4) {
      const end = Math.min(d + 4, to);
      const [l, r] = bounds(d);
      run(d, end, (l + r) / 2, -0.82, r - l, 1.57, 0xaca89e);
      for (const edge of [l, r]) {
        const p = P(d, edge);
        if (onTrack(p.x, p.y, p.z, -0.2)) continue;
        run(d, end, edge, -0.25, 0.48, 1.25, steel);
        run(d, end, edge, 0.96, 0.08, 0.08, iron);
        run(d, end, edge, 0.55, 0.06, 0.06, iron);
        across(d, edge, 0.19, edge, 0.98, 0.08, 0.08, iron);
      }
    }
    for (const d of piers) {
      const [l, r] = bounds(d);
      const x = (l + r) / 2,
        w = r - l;
      for (const f of [-1, 1]) {
        const u = x + f * w * 0.26;
        const p = P(d, u);
        if (
          tracks.some((l) =>
            l.some(
              (v) =>
                v.y < p.y - 3 &&
                v.y > p.y - 25 &&
                Math.hypot(v.x - p.x, v.z - p.z) < 4.8,
            ),
          )
        )
          continue;
        across(d, u - 1.25, -13, u + 1.25, -13, 2.4, 23.1, concrete);
        across(d, u - 2, -2.18, u + 2, -2.18, 3.1, 1.38, concrete);
      }
    }
  }
  viaduct(1236, 1376, -3.3, 7.7, [1242, 1274, 1292, 1334, 1368]);
  viaduct(
    1584,
    1932,
    -3.2,
    7.55,
    [1592, 1621, 1664, 1698, 1728, 1764, 1796, 1824, 1876, 1908],
  );
  viaduct(
    5156,
    5640,
    (d) => -7.5 - 16 * T.MathUtils.smoothstep(d, 5510, 5640),
    13.75,
    [
      5180, 5210, 5246, 5283, 5320, 5360, 5394, 5431, 5470, 5507, 5541, 5594,
      5620,
    ],
  );
  viaduct(5692, 5812, -33, 17, [5704, 5730, 5779, 5805]);
  // Follow the neighbouring rail alignments at their own grades across
  // Čuprova and the floodplain, including tracks that dive under ours.
  for (const [start, end] of [
    [1236, 1376],
    [1584, 1932],
  ]) {
    const mid = P((start + end) / 2);
    const stations = [];
    for (let d = start; d <= end; d += 4) stations.push(P(d));
    const down = new T.Vector3(0, -0.8, 0);
    for (const line of tracks)
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1],
          b = line[i];
        if (a.distanceTo(mid) > (end - start) / 2 + 45) continue;
        let nearest = stations[0];
        for (const p of stations)
          if (p.distanceToSquared(a) < nearest.distanceToSquared(a))
            nearest = p;
        if (
          nearest.distanceTo(a) > 33 ||
          nearest.distanceTo(a) < 7 ||
          nearest === stations[0] ||
          nearest === stations.at(-1)
        )
          continue;
        beam(a.clone().add(down), b.clone().add(down), 4.8, 1.42, concrete);
      }
  }
  vitkov(P, beam, mesh, plaster);
}

function vitkov(P, beam, mesh, plaster) {
  const lining = [],
    chainage = [],
    masonry = [];
  const quad = (dest, a, b, c, d) => dest.push(a, b, c, a, c, d);
  // Four times a white surface: bright enough to read as a source.
  const light = new T.MeshBasicMaterial({
    color: new T.Color(0xffe6aa).multiplyScalar(4),
  });
  for (const [center, start, end] of [
    [-2, 3792, 5140],
    [14.5, 3792, 5140],
  ]) {
    const ring = (s, i, r = 5.32) =>
      P(
        s,
        center + r * Math.cos((i * Math.PI) / 20),
        3.12 + r * Math.sin((i * Math.PI) / 20),
      );
    for (let s = start; s < end; s += 8) {
      const t = Math.min(s + 8, end);
      for (let i = 0; i < 20; i++) {
        const u = i / 20,
          v = (i + 1) / 20;
        quad(lining, ring(s, i), ring(s, i + 1), ring(t, i + 1), ring(t, i));
        for (const pair of [
          [u, s],
          [v, s],
          [v, t],
          [u, s],
          [v, t],
          [u, t],
        ])
          chainage.push(...pair);
      }
      for (const f of [-1, 1]) {
        const x = center + 5.32 * f;
        quad(lining, P(s, x, -1), P(t, x, -1), P(t, x, 3.13), P(s, x, 3.13));
        for (const pair of [
          [0, s],
          [0, t],
          [0.05, t],
          [0, s],
          [0.05, t],
          [0.05, s],
        ])
          chainage.push(...pair);
        if (center < 0) {
          beam(
            P(s, x - f * 0.6, 0.37),
            P(t, x - f * 0.6, 0.37),
            1.2,
            0.51,
            0x99978c,
          );
          beam(
            P(s, x - f * 0.2, 1.51),
            P(t, x - f * 0.2, 1.51),
            0.11,
            0.12,
            0x434646,
          );
          if ((s - start) % 24 === 0) {
            const m = mesh(
              new T.BoxGeometry(0.14, 0.18, 1.34),
              light,
              undefined,
              false,
            );
            m.position.copy(P(s, x - f * 0.23, 2.85));
            m.lookAt(P(t, x - f * 0.23, 2.85));
          }
        }
      }
      if (center < 0)
        beam(P(s, center, -0.16), P(t, center, -0.16), 10.75, 0.4, 0x434341);
    }
    for (const s of [start, end]) {
      for (let i = 0; i < 20; i++) {
        const a = ring(s, i),
          b = ring(s, i + 1);
        const top = (v) => new T.Vector3(v.x, P(s).y + 10.16, v.z);
        quad(masonry, a, b, top(b), top(a));
        beam(a, b, 0.47, 0.49, 0xddd8c9);
      }
      for (const f of [-1, 1]) {
        const x = center + f * 6.79;
        beam(P(s, x - 1.47, 4.4), P(s, x + 1.47, 4.4), 1.1, 11.4, 0xada99f);
        beam(
          P(s, center + f * 5.32, 0),
          P(s, center + f * 5.32, 3.17),
          0.47,
          0.47,
          0xddd8c9,
        );
      }
      beam(
        P(s, center - 8.25, 10.17),
        P(s, center + 8.25, 10.17),
        1.21,
        0.47,
        0xd5cfbc,
      );
    }
  }
  const skin = new T.BufferGeometry().setFromPoints(lining);
  skin.setAttribute("chainage", new T.Float32BufferAttribute(chainage, 2));
  skin.computeVertexNormals();
  mesh(skin, liningMaterial(0x6b6761, plaster));
  const face = new T.BufferGeometry().setFromPoints(masonry);
  face.computeVertexNormals();
  mesh(
    face,
    new T.MeshLambertMaterial({ color: 0xb5b0a7, side: T.DoubleSide }),
  );
}
