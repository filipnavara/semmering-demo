import * as T from "three";

// Measure perpendicular to the ride at each deck section. The running
// line changes sides at a crossover and the approaches carry extra tracks.
export function riverSections(P, rails) {
  const segments = [];
  const bounds = new T.Box3();
  for (let d = 3400; d <= 4030; d += 5) bounds.expandByPoint(P(d));
  bounds.expandByScalar(16);
  for (const line of rails)
    for (let i = 1; i < line.length; i++) {
      if (bounds.containsPoint(line[i])) segments.push([line[i - 1], line[i]]);
    }
  const sections = [];
  for (let d = 3400; d <= 4030; d += 5) {
    const origin = P(d),
      right = P(d, 1).sub(origin);
    const forward = new T.Vector3(right.z, 0, -right.x);
    let left = 0,
      outer = 0;
    for (const [a, b] of segments) {
      if (
        Math.abs(a.x - origin.x) > 14 ||
        Math.abs(a.z - origin.z) > 14 ||
        Math.abs(a.y - origin.y) > 1
      )
        continue;
      const s = (a.x - origin.x) * forward.x + (a.z - origin.z) * forward.z;
      const t = (b.x - origin.x) * forward.x + (b.z - origin.z) * forward.z;
      if (Math.sign(s) === Math.sign(t) || s === t) continue;
      const x = a
        .clone()
        .lerp(b, s / (s - t))
        .sub(origin)
        .dot(right);
      left = Math.min(left, x);
      outer = Math.max(outer, x);
    }
    sections.push({ d, left: left - 3.4, right: outer + 3.4 });
  }
  return sections;
}

export function riverBridge(P, rails, beam, mesh, iron, lamps = []) {
  const sections = riverSections(P, rails);
  const faces = [];
  function quad(a, b, c, d) {
    faces.push(a, b, c, a, c, d);
  }
  function profile({ d, left, right }) {
    return [P(d, left, 0), P(d, right, 0), P(d, right, -1.5), P(d, left, -1.5)];
  }
  // Share exact corner positions between adjacent deck sections on bends.
  let previous;
  for (const section of sections) {
    const { d, left, right } = section;
    const corners = profile(section);
    if (previous) {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(previous[i], previous[j], corners[j], corners[i]);
      }
    } else quad(...corners);
    previous = corners;
    for (const [edge, sign] of [
      ["left", 1],
      ["right", -1],
    ]) {
      const x = section[edge] + sign * 0.26;
      beam(P(d, x, 0), P(d, x, 1.05), 0.1, 0.1, iron);
      if (d >= 3650 && d <= 3960 && d % 20 === 0)
        lamps.push([P(d, x, 1.14), P(d, x, 0.18), 0.4]);
      const next = sections[(d - 3400) / 5 + 1];
      if (!next) continue;
      const X = next[edge] + sign * 0.26;
      for (const y of [0.5, 1])
        beam(P(d, x, y), P(next.d, X, y), 0.085, 0.09, iron);
      beam(P(d, x, 0.05), P(next.d, X, 0.05), 0.42, 0.19, 0x948878);
    }
    if (d < 3650 && d % 20 === 0) {
      beam(P(d, left + 0.8, -7), P(d, right - 0.8, -7), 2.8, 12, 0x928474);
      beam(
        P(d, left + 0.3, -1.83),
        P(d, right - 0.3, -1.83),
        3.25,
        0.84,
        0xa99a85,
      );
    }
  }
  quad(...previous);
  const deck = new T.BufferGeometry().setFromPoints(faces);
  deck.computeVertexNormals();
  mesh(deck, new T.MeshLambertMaterial({ color: iron, side: T.DoubleSide }));
  // The river spans are straight and have a constant track spacing.
  const mid = sections.find((s) => s.d === 3750);
  const centre = (mid.left + mid.right) / 2;
  const metal = 0x604336;
  for (let d = 3650; d < 3866; d += 6) {
    beam(
      P(d, centre - 1.9, 6.12),
      P(d + 6, centre - 1.9, 6.12),
      0.03,
      0.03,
      0x403935,
    );
    for (const f of [-1, 1]) {
      const x = centre + f * 4.85;
      for (const y of [0.04, 0.64])
        beam(P(d, x, y), P(d + 6, x, y), 0.78, 0.084, 0x765844);
      for (const off of [-0.25, 0.25])
        beam(P(d, x + off, -1.34), P(d + 6, x + off, -1.34), 0.22, 0.19, metal);
    }
  }
  for (let j = 0; j < 3; j++) {
    const start = 3650 + 72 * j;
    for (const x of [centre - 4.85, centre + 4.85]) {
      const top = (i) =>
        P(start + 6 * i, x, 7.75 + 4.4 * Math.sin((Math.PI * i) / 12));
      const low = (i) => P(start + 6 * i, x, 0.29);
      for (let i = 0; i <= 12; i++) {
        beam(low(i), top(i), 0.32, 0.36, metal);
        const post = start + 6 * i;
        // Flanges and plates where the lattice meets each chord.
        const side = Math.sign(x - centre);
        for (const f of [-1, 1]) {
          const flange = side * f * 0.19;
          beam(
            P(post, x + flange, 0.29),
            top(i).addScaledVector(P(post, 1).sub(P(post)), flange),
            0.46,
            0.065,
            0x735546,
          );
        }
        for (const [y, h] of [
          [0.5, 0.9],
          [top(i).y - P(post).y - 0.11, 1.08],
        ]) {
          beam(P(post - 0.43, x, y), P(post + 0.43, x, y), 0.53, h, 0x6d5041);
          for (const dx of [-0.32, 0.32])
            for (const dy of [-0.3, 0.3]) {
              beam(
                P(post + dx, x - 0.286, y + dy),
                P(post + dx, x + 0.286, y + dy),
                0.062,
                0.062,
                0x9b7c63,
              );
            }
        }
        if (i % 4 === 0) {
          const anchor = P(post, x, 7.23);
          beam(anchor, P(post, x, 6.11), 0.06, 0.06, 0x463d33);
          beam(
            P(post, x, 6.15),
            P(post, centre + side * 1.9, 6.15),
            0.066,
            0.07,
            0x423e37,
          );
          beam(
            anchor,
            P(post, centre + side * 2.35, 6.15),
            0.065,
            0.068,
            0x59483c,
          );
        }
        if (i === 12) break;
        beam(top(i), top(i + 1), 0.59, 0.66, metal);
        beam(low(i), low(i + 1), 0.51, 0.64, metal);
        beam(
          i % 2 ? low(i) : top(i),
          i % 2 ? top(i + 1) : low(i + 1),
          0.25,
          0.25,
          metal,
        );
        if (x > centre) {
          const left = top(i).add(
            P(start + i * 6, centre - 4.85).sub(P(start + i * 6, x)),
          );
          beam(left, top(i), 0.36, 0.41, metal);
          beam(left, top(i + 1), 0.15, 0.16, metal);
          const opposite = top(i + 1).add(
            P(post + 6, centre - 4.85).sub(P(post + 6, x)),
          );
          beam(top(i), opposite, 0.15, 0.16, metal);
          if (i === 11) beam(opposite, top(i + 1), 0.36, 0.41, metal);
        }
      }
    }
  }
  for (const d of [3650, 3722, 3794, 3866]) {
    masonry(P, d, centre, mesh);
  }
}

// Tapered ashlar piers with semicircular cutwaters. Texture coordinates
// follow the perimeter so courses continue around both rounded ends.
function masonry(P, d, centre, mesh) {
  const points = [],
    uv = [],
    colors = [];
  const rings = [
    [-14, 2.52, 0x554f48],
    [-10, 2.52, 0x685f52],
    [-9.75, 2.28, 0x7d7466],
    [-9.3, 2.18, 0x9f907c],
    [-2.2, 1.8, 0xb6a58c],
    [-2, 2.04, 0xc0ad99],
    [-1.38, 2.04, 0xb6aa97],
  ];
  const across = P(d, 1).sub(P(d)),
    forward = new T.Vector3(across.z, 0, -across.x);
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 block;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nblock=uv;",
      );
    shader.fragmentShader =
      "varying vec2 block;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 t=block*vec2(.93,2.1);
 t.x+=mod(floor(t.y),2.)*.5;
 vec2 r=abs(fract(t)-.5);
 float shade=fract(sin(dot(floor(t),vec2(23.435,41.32)))*524.31);
 float mortar=smoothstep(.439,.498,max(r.x,r.y));
 diffuseColor.rgb*=(.73+.36*shade)*(1.-mortar*.36);
 `,
      );
  };
  const point = (k, i) => {
    const [h, r] = rings[k],
      s = i > 12 ? -1 : 1,
      theta = ((i % 13) * Math.PI) / 12;
    return P(d, centre + s * (4.6 + r * Math.sin(theta)), h).addScaledVector(
      forward,
      s * r * Math.cos(theta),
    );
  };
  for (let k = 1; k < rings.length; k++) {
    let u = 0;
    for (let i = 0; i < 26; i++) {
      const j = (i + 1) % 26;
      const v = u + point(3, i).distanceTo(point(3, j));
      for (const [a, b] of [
        [k - 1, i],
        [k - 1, j],
        [k, j],
        [k - 1, i],
        [k, j],
        [k, i],
      ]) {
        points.push(point(a, b));
        uv.push(b === i ? u : v, rings[a][0]);
        colors.push(...new T.Color(rings[a][2]).toArray());
      }
      u = v;
    }
  }
  const g = new T.BufferGeometry().setFromPoints(points);
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  mesh(g, mat);
}
