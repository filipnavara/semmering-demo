import * as T from "three";

// Span the track group with lattice portals, keeping posts in the gaps.
export function equipment({ prefix, pos, beam, mesh, onTrack, elevation }) {
  const iron = 0x516063,
    cable = 0x393e3d;
  const P = (d, x = 0, y = 0) => pos(d - prefix, x, y);
  function space(d, offset) {
    for (let i = 0; i < 60; i++) {
      const x = offset + Math.sign(offset) * i * 0.25,
        p = P(d, x);
      if (!onTrack(p.x, p.y, p.z, -0.44)) return x;
    }
    return offset;
  }
  function portal(d, width, tracks) {
    // Anchor the Nusle portal on the two outer deck edges.
    const left = d === 2130 ? -14.75 : space(d, -width),
      right =
        d === 2130
          ? 3.18
          : space(d, { 319: 23, 359: 16, 399: 13, 439: 10.5 }[d] ?? width);
    const cross = (x, y, X, Y, w, h, c = iron) =>
      beam(P(d, x, y), P(d, X, Y), w, h, c);
    for (const x of [left, right]) {
      const p = P(d, x);
      const floor = d === 2130 ? 0 : Math.min(0, elevation(p) - p.y);
      cross(x, floor - 0.25, x, 8.48, 0.21, 0.23);
      cross(x, floor - 0.36, x, 0.47, 0.58, 0.58, 0x928e80);
      cross(x, 6.45, x - Math.sign(x) * 1.58, 7.85, 0.115, 0.115);
    }
    for (const y of [7.85, 8.48]) cross(left, y, right, y, 0.13, 0.106);
    const n = Math.ceil((right - left) / 1.28);
    for (let i = 0; i < n; i++) {
      const y = i % 2 ? 7.85 : 8.48;
      cross(
        left + ((right - left) * i) / n,
        y,
        left + ((right - left) * (i + 1)) / n,
        16.33 - y,
        0.054,
        0.06,
      );
    }
    for (const x of tracks) {
      cross(x, 7.85, x, 7.21, 0.074, 0.07, cable);
      for (const y of [7.62, 7.49, 7.36])
        cross(x, y, x, y + 0.05, 0.19, 0.19, 0x624b3d);
      cross(x + 1.12, 7.84, x, 6.12, 0.056, 0.055);
      cross(x, 6.1, x, 7.21, 0.036, 0.038, cable);
    }
  }
  for (const [from, to, width, tracks] of [
    [159, 439, 31, [-21, -5, 0, 14, 19]],
    [1690, 3370, 9, [-4.5, 0]],
    [4050, 4450, 12, [-4.4, 0]],
    [4510, 5290, 26, [-19, -14, 0, 4.7, 9.4, 14.2]],
  ]) {
    for (let d = from; d <= to; d += 40) {
      // End the outer wire runs where the yard narrows along the street.
      const active = tracks.filter(
        (x) =>
          x <= 0 ||
          (d >= 4550 && d <= 4750 && x <= 9.4) ||
          d < 319 ||
          (d === 319 && x === 14),
      );
      portal(d, width, active);
      if (d + 40 > to) continue;
      for (const x of active) {
        if (x > 0 && (d === 4750 || d === 319 || (x === 19 && d === 279)))
          continue;
        const start = P(d, x, 6.12),
          end = P(d + 40, x, 6.12);
        const wire = (i, h = 6.12) => {
          const a = start.clone().lerp(end, i / 5);
          a.y += h - 6.12;
          return a;
        };
        beam(start, end, 0.029, 0.026, cable);
        const y = (t) => 7.24 - 2.25 * t * (1 - t);
        for (let i = 0; i < 5; i++) {
          const a = wire(i, y(i / 5));
          beam(a, wire(i + 1, y((i + 1) / 5)), 0.023, 0.024, cable);
          if (i) beam(a, wire(i), 0.018, 0.019, cable);
        }
      }
    }
  }
  // Simplified platform departure signals with projecting lamp hoods.
  for (const [d, offset, clear] of [
    [152, 2.7, true],
    [152, -8, false],
    [152, 16.4, false],
    [410, 3.8, true],
    [2480, 3.5, true],
    [3250, -9, false],
    [4768, -2.6, true],
    [4768, -16.9, false],
    [4768, 7.2, false],
    [5300, 4, true],
    [8670, 3.3, true],
    [9280, 3.3, true],
    [12440, 3.4, true],
  ]) {
    const x = space(d, offset);
    const post = (y, Y, w, c) => beam(P(d, x, y), P(d, x, Y), w, w, c);
    post(-0.5, 4.35, 0.144, 0xcccbc0);
    post(-0.5, 0.4, 0.52, 0x88867b);
    for (let i = 0; i < 4; i++)
      post(0.55 + i * 0.72, 0.87 + i * 0.72, 0.152, 0xad3930);
    const point = (y, back) => P(d - back, x, y);
    for (const dx of [-0.168, 0.168])
      beam(
        P(d + 0.36, x + dx, 0.18),
        P(d + 0.36, x + dx, 4.75),
        0.038,
        0.038,
        iron,
      );
    for (let i = 0; i < 15; i++)
      beam(
        P(d + 0.36, x - 0.17, 0.3 + i * 0.3),
        P(d + 0.36, x + 0.17, 0.3 + i * 0.3),
        0.038,
        0.038,
        iron,
      );
    for (const y of [0.65, 3.25, 4.56])
      beam(point(y, 0), point(y, -0.38), 0.09, 0.075, iron);
    beam(point(0.15, -1.62), point(1.34, -1.62), 0.65, 0.52, 0xa7a699);
    beam(point(1.34, -1.62), point(1.41, -1.62), 0.72, 0.59, iron);
    beam(point(3.32, 0), point(4.99, 0), 0.44, 0.44, 0x22282a);
    for (let i = 0; i < 4; i++) {
      const y = 4.72 - i * 0.38;
      const c =
        clear && i === 0 ? 0x66ff9a : !clear && i === 2 ? 0xff3929 : 0x101715;
      const lamp = mesh(
        new T.SphereGeometry(0.119, 10, 7),
        new T.MeshBasicMaterial({ color: c }),
        undefined,
        false,
      );
      lamp.position.copy(point(y, 0.222));
      beam(point(y + 0.14, 0.12), point(y + 0.14, 0.5), 0.31, 0.04, 0x242829);
    }
  }
}
