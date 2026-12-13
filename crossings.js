import landingPlans from "./landings.json" with { type: "json" };
import {
  transverse,
  forecourt,
  stationJoint,
  serviceUnderpass,
} from "./wilsonova.js";
import { corridorBridges } from "./corridor.js";
import * as T from "three";

// IPR mosty 1000213, projected onto the route from Smíchov. The east
// face of the first free pier is set back to clear the skew lower track.
const supports = [
  [3515, 3521],
  [3538.2, 3542.3],
  [3555.7, 3560.8],
  [3573.8, 3578.1],
  [3592.2, 3598.2],
  [3612, 3619.7],
];
export function upperViaduct(pos, mesh) {
  const points = [],
    colors = [];
  const spring = 225;
  function point(s, x, y) {
    const p = pos(s, x);
    p.y = y;
    return p;
  }
  const rim = (s, x) => pos(s, x, -0.92);
  function panel(a, b, c, d, shade = 1) {
    for (const v of [a, b, c, a, c, d]) {
      points.push(v);
      colors.push(shade, shade, shade);
    }
  }
  function block(a, b, half, bottom, top, shade) {
    const row = (s, y) => [point(s, -half, y), point(s, half, y)];
    const [A, B] = row(a, bottom),
      [C, D] = row(b, bottom),
      [E, F] = row(a, top),
      [G, H] = row(b, top);
    for (const side of [
      [A, B, F, E],
      [D, C, G, H],
      [A, E, G, C],
      [B, D, H, F],
      [E, F, H, G],
      [A, C, D, B],
    ])
      panel(...side, shade);
  }
  for (const [i, [a, b]] of supports.entries()) {
    block(a, b, 3.55, 202, spring, 1);
    block(a - 0.19, b + 0.19, 3.78, spring - 0.48, spring + 0.07, 1.28);
    for (const f of [-1, 1]) {
      const x = f * 3.55;
      panel(point(a, x, spring), point(b, x, spring), rim(b, x), rim(a, x));
      panel(point(a, x, spring), point(a, -x, spring), rim(a, -x), rim(a, x));
    }
    if (!i) continue;
    const start = supports[i - 1][1],
      radius = (a - start) / 2,
      mid = start + radius;
    function arch(k, x, extra = 0) {
      const theta = (k * Math.PI) / 28;
      return point(
        mid - (radius + extra) * Math.cos(theta),
        x,
        spring + (5.95 + extra) * Math.sin(theta),
      );
    }
    for (let k = 0; k < 28; k++) {
      panel(
        arch(k, -3.55),
        arch(k, 3.55),
        arch(k + 1, 3.55),
        arch(k + 1, -3.55),
        0.66,
      );
      for (const f of [-1, 1]) {
        const x = 3.55 * f,
          edge = f * 3.59;
        const s = (j) => mid - radius * Math.cos((j * Math.PI) / 28);
        panel(arch(k, x), arch(k + 1, x), rim(s(k + 1), x), rim(s(k), x));
        panel(
          arch(k, edge),
          arch(k + 1, edge),
          arch(k + 1, edge, 0.62),
          arch(k, edge, 0.62),
          k % 2 ? 1.38 : 1.55,
        );
      }
    }
  }
  const g = new T.BufferGeometry().setFromPoints(points);
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({
    color: 0xb39e81,
    vertexColors: true,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 pier;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npier=position;",
      );
    shader.fragmentShader =
      "varying vec3 pier;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
   vec3 norm=normalize(cross(dFdx(pier),dFdy(pier)));
   vec2 courses=vec2(abs(norm.x)>abs(norm.z)?pier.z:pier.x,pier.y*2.35);
   courses.x+=.5*mod(floor(courses.y),2.);
   float block=fract(sin(dot(floor(courses),vec2(12.53,7.33)))*943.32);
   vec2 edge=abs(fract(courses)-.5);
   float joint=smoothstep(.435,.49,max(edge.x,edge.y));
   float detail=1.-smoothstep(.15,.95,length(fwidth(courses)));
   diffuseColor.rgb*=mix(.91,.8+.32*block-.32*joint,detail)*mix(.63,1.,smoothstep(211.,224.,pier.y));`,
      );
  };
  return mesh(g, mat);
}

export function roadBridges(
  beam,
  mesh,
  lamps = [],
  level,
  planLanding = ({ id }) => landingPlans[id],
) {
  const clearance = [];
  const asphalt = 0x5b5e61,
    concrete = 0xaea99d,
    iron = 0x41545a,
    paint = 0xeee9d9;
  // Share one vertex-colour mesh per city block across adjacent spans.
  const surfaces = new Map();
  function deck(
    path,
    width,
    lanes,
    {
      depth = lanes ? 1.12 : 0.45,
      ends = [1, path.length - 2],
      piers,
      abutments = piers ? [] : ends,
      metro = false,
      bottom = -14,
      tram = false,
      sharedTram = false,
      openEnds = 0,
      merge = false,
      station = false,
      dividedStart = false,
      elevatedStart = false,
      elevatedEnd = false,
      squareEnd = false,
      opening,
    } = {},
  ) {
    const road = lanes > 0,
      laneWidth =
        lanes === 8
          ? 3.5
          : lanes === 1
            ? Math.min(3.8, width * 2 - 1.25)
            : lanes === 6
              ? 3.56
              : lanes === 4
                ? 3.4
                : lanes === 3
                  ? 3.15
                  : Math.min(3.9, width - 0.65),
      curb = (laneWidth * lanes) / 2;
    const axis = path.map(([x, y, z]) => new T.Vector3(x, z, -y));
    const cross = axis.map((p, i) =>
      axis[Math.min(axis.length - 1, i + 1)]
        .clone()
        .sub(axis[Math.max(0, i - 1)])
        .cross(new T.Vector3(0, 1, 0))
        .normalize(),
    );
    // Give all three decks the same transverse joint at the merge.
    if (station) cross[0].copy(transverse);
    if (squareEnd) cross.at(-1).set(1, 0, 0);
    if (merge) for (const i of [11, 12, 13]) cross[i].set(1, 0, 0);
    const at = (i, x, y = 0) =>
      axis[i]
        .clone()
        .addScaledVector(cross[i], x)
        .add(new T.Vector3(0, y, 0));
    const layers = new Map();
    const landings = [];
    if (road && level) {
      if (!station && !elevatedStart) landings.push(0);
      if (!elevatedEnd) landings.push(axis.length - 1);
    }
    const offset = tram ? -3.2 : 0;
    const approaches = [];
    for (const i of landings) {
      // Correct small survey offsets, keeping the deck above the higher
      // lane on a cambered road. Do not follow cliffs outside the road.
      const p = axis[i],
        h = level(p);
      const high = Math.max(
        h,
        ...[-0.65, 0.65].map((f) => level(at(i, curb * f))),
      );
      p.y = h + Math.min(0.32, high - h) + 0.06;
    }
    for (const i of landings) {
      const p = axis[i];
      const id = [p.x, -p.z].map((x) => x.toFixed(2)).join(",");
      const dir = cross[i]
        .clone()
        .cross(new T.Vector3(0, 1, 0))
        .multiplyScalar(i === 0 ? 1 : -1);
      const [rows, shift, scale, lift, median = 0] = planLanding({
        id,
        divided: i === 0 && dividedStart,
        axis: p.clone(),
        neighbor: axis[i === 0 ? 1 : i - 1].clone(),
        cross: cross[i],
        dir,
        curb,
        offset,
        lanes,
      }) ?? [6, 0, 1, 0];
      approaches.push({ i, dir, rows, shift, scale, lift, median });
    }
    for (const { i, lift } of approaches) axis[i].y += lift;
    for (let i = 1; i < axis.length; i++) {
      const count = Math.ceil(axis[i - 1].distanceTo(axis[i]) / 4);
      for (let j = 0; j <= count; j++)
        for (let x = -width; x <= width; x += 3)
          clearance.push(
            at(i - 1, x)
              .lerp(at(i, x), j / count)
              .toArray(),
          );
    }
    const panel = (color, a, b, c, d) => {
      if (!layers.has(color)) layers.set(color, []);
      layers.get(color).push(a, b, c, a, c, d);
    };
    if (merge) {
      forecourt(panel, beam, lamps, clearance, level);
      serviceUnderpass(panel, beam, lamps, clearance);
    }
    // Feather the last few metres into the actual pavement across
    // the whole carriageway, including the shoulders. Close exposed edges.
    for (const { i, dir, rows, shift, scale, median } of approaches) {
      const cols = 2 * Math.ceil(width);
      // Use the far edge as the grade target. A dip in a terrain cell
      // between the bank and the deck must not put a kink in the road.
      const point = (fraction, k) => {
        const t = k / rows;
        const start = at(i, offset + fraction * curb);
        const end = at(
          i,
          offset +
            shift +
            fraction * curb * scale +
            Math.sign(fraction) * median,
        ).addScaledVector(dir, rows);
        const target = level(end) + 0.02;
        end.y = Math.max(target, start.y - rows * 0.14);
        const p = start.lerp(end, t);
        // Keep paint visible on a mild crown without following an
        // unrelated hillside or a lower road at the edge.
        p.y += T.MathUtils.clamp(level(p) + 0.02 - p.y, 0, 0.15) * t;
        return p;
      };
      const row = (k) =>
        Array.from({ length: cols + 1 }, (_, j) =>
          point((2 * j) / cols - 1, k),
        );
      let prev = row(0);
      for (let k = 1; k <= rows; k++) {
        const next = row(k);
        for (let j = 0; j < cols; j++)
          panel(asphalt, prev[j], prev[j + 1], next[j + 1], next[j]);
        for (const j of [0, cols]) {
          const a = prev[j],
            b = next[j];
          const base = (p) => p.clone().setY(Math.min(p.y, level(p)) - 0.12);
          panel(concrete, a, b, base(b), base(a));
        }
        prev = next;
      }
      if (!tram && !sharedTram) {
        for (let j = 1; j < lanes; j++) {
          const x = (j - lanes / 2) * laneWidth;
          const median = lanes >= 4 && j === lanes / 2;
          const mark = (dx, k) => {
            const f = (x + dx) / curb;
            const p = point(f, k);
            p.y += 0.035;
            return p;
          };
          const start = median ? 0 : 0.5,
            end = median ? rows : 2.7;
          panel(
            paint,
            mark(-0.08, start),
            mark(0.08, start),
            mark(0.08, end),
            mark(-0.08, end),
          );
        }
      }
    }
    for (let i = 1; i < axis.length; i++) {
      const n = Math.ceil(axis[i].distanceTo(axis[i - 1]) / 2.3);
      const line = (x, y, w, h, color) =>
        beam(at(i - 1, x, y), at(i, x, y), w, h, color);
      const strip = (x, X, y, c, t0 = 0, t1 = 1) => {
        const point = (u, t) => at(i - 1, u, y).lerp(at(i, u, y), t);
        panel(c, point(x, t0), point(X, t0), point(X, t1), point(x, t1));
      };
      strip(-width, width, -depth, concrete);
      strip(-width, width, 0, road ? asphalt : 0xc2b7a3);
      // Wilsonova: the two ramps end flush at section 11. Narrow
      // their outside shoulders to the main road over the next 62 m.
      if (merge && (i === 12 || i === 13)) {
        for (const f of [-1, 1]) {
          const extra = f > 0 ? 9.1 : 10.9;
          const edge = (j, inset, h) =>
            at(j, f * (width + (extra * (13 - j)) / 2 - inset), h);
          const ribbon = (d, h, D, H, color) =>
            panel(
              color,
              edge(i - 1, d, h),
              edge(i, d, h),
              edge(i, D, H),
              edge(i - 1, D, H),
            );

          panel(
            asphalt,
            edge(i - 1, 0, 0),
            edge(i, 0, 0),
            at(i, f * width, 0),
            at(i - 1, f * width, 0),
          );
          panel(
            concrete,
            edge(i - 1, 0, -depth),
            edge(i, 0, -depth),
            at(i, f * width, -depth),
            at(i - 1, f * width, -depth),
          );
          ribbon(0, -depth, 0, 0.14, concrete);
          strip(f * 0.08, f * 0.2, 0.04, paint);
          const shoulder = (j, x, y) =>
            edge(
              j,
              T.MathUtils.lerp(
                f > 0 ? 0.65 : 0.725,
                width - curb,
                (j - 11) / 2,
              ) + x,
              y,
            );
          panel(
            0xbfb8ab,
            edge(i - 1, 0, 0.14),
            edge(i, 0, 0.14),
            shoulder(i, 0, 0.14),
            shoulder(i - 1, 0, 0.14),
          );
          panel(
            paint,
            shoulder(i - 1, 0.16, 0.04),
            shoulder(i, 0.16, 0.04),
            shoulder(i, 0.29, 0.04),
            shoulder(i - 1, 0.29, 0.04),
          );
          for (const y of [0.56, 1.14])
            beam(edge(i - 1, 0.14, y), edge(i, 0.14, y), 0.078, 0.079, iron);
          for (let j = 0; j < n; j++) {
            const p = edge(i - 1, 0.14, 0).lerp(edge(i, 0.14, 0), j / n);
            beam(
              p,
              p.clone().add(new T.Vector3(0, 1.17, 0)),
              0.083,
              0.083,
              iron,
            );
          }
          for (let j = 0; j < n; j += 4)
            strip(
              f * (curb - 0.29),
              f * (curb - 0.16),
              0.041,
              paint,
              j / n,
              (j + 1) / n,
            );
        }
      }
      if (sharedTram) {
        for (const x of [-1.76, 1.76]) {
          for (const d of [-0.755, 0.755]) {
            line(x + d, 0.046, 0.235, 0.034, 0x353330);
            line(x + d, 0.074, 0.095, 0.032, 0xbabdb9);
          }
          line(x, 5.72, 0.035, 0.035, 0x373a38);
        }
        const poles = Math.ceil(axis[i].distanceTo(axis[i - 1]) / 31);
        for (let j = 0; j < poles; j++) {
          const wire = (x, y) => at(i - 1, x, y).lerp(at(i, x, y), j / poles);
          for (const x of [-5.3, 5.3])
            beam(wire(x, 0.1), wire(x, 6.1), 0.14, 0.14, iron);
          beam(wire(-5.3, 5.77), wire(5.3, 5.77), 0.06, 0.06, iron);
        }
      }
      for (const f of [-1, 1]) {
        const x = f * (width - 0.14),
          side = f * width;
        panel(
          concrete,
          at(i - 1, side, -depth),
          at(i, side, -depth),
          at(i, side, 0.14),
          at(i - 1, side, 0.14),
        );
        // Continue the pavement across a slip-road merge without a fence.
        if (
          opening?.(i, f) ||
          i > axis.length - 1 - openEnds ||
          (merge && i >= 12 && i <= 13)
        )
          continue;
        line(x, 0.045, 0.32, 0.25, concrete);
        for (const y of [0.56, 1.14]) line(x, y, 0.078, 0.079, iron);
        for (let j = 0; j < n; j++) {
          const p = at(i - 1, x).lerp(at(i, x), j / n);
          beam(p, p.clone().add(new T.Vector3(0, 1.17, 0)), 0.083, 0.083, iron);
        }
        if (road) {
          if (tram && f === 1) {
            strip(0.7, 7.15, 0.016, 0x897e70);
            strip(7.15, side, 0.14, 0xbfb8ab);
            for (const center of [2.26, 5.51])
              for (const dx of [-0.755, 0.755]) {
                line(center + dx, 0.037, 0.24, 0.046, 0x3c3936);
                line(center + dx, 0.069, 0.1, 0.04, 0xcacbc6);
              }
          } else strip(offset + f * curb, side, 0.14, 0xbfb8ab);
          line(offset + f * curb, 0.068, 0.14, 0.155, concrete);
          strip(
            offset + f * (curb - 0.29),
            offset + f * (curb - 0.16),
            0.041,
            paint,
          );
          if (lanes >= 4) strip(f * 0.08, f * 0.2, 0.04, paint);
        }
      }
      if (metro) line(0, -5, 13.2, 8, 0x928e86);
      if (lanes === 6) line(0, 0.39, 0.45, 0.8, concrete);
      for (let j = 1; j < lanes; j++) {
        if (lanes >= 4 && j === lanes / 2) continue;
        const x = offset + (j - lanes / 2) * laneWidth;
        for (let k = 0; k < n; k += 4)
          strip(x - 0.075, x + 0.075, 0.04, paint, k / n, (k + 1) / n);
      }
    }
    const key = [
      Math.floor(axis[0].x / 300),
      Math.floor(axis[0].z / 300),
    ].join();
    if (!surfaces.has(key)) surfaces.set(key, { vertices: [], colors: [] });
    const { vertices, colors } = surfaces.get(key);
    for (const [color, faces] of layers) {
      const c = new T.Color(color);
      for (const v of faces) {
        vertices.push(v.x, v.y, v.z);
        colors.push(c.r, c.g, c.b);
      }
    }
    if (piers) {
      for (const [i, x] of piers) {
        const top = metro ? -9 : -depth;
        const base = metro ? -53 : bottom;
        for (const f of width < 6 ? [0] : [-1, 1]) {
          const offset = x + f * (metro ? 5.4 : width > 12 ? 6.8 : 2.6);
          beam(
            at(i, offset, base),
            at(i, offset, top),
            metro ? 3.7 : 1.8,
            metro ? 3.7 : 1.8,
            concrete,
          );
        }
        if (!metro)
          beam(
            at(i, -Math.min(width - 0.5, 10), top - 0.58),
            at(i, Math.min(width - 0.5, 10), top - 0.58),
            2.1,
            1.2,
            concrete,
          );
      }
    }
    for (const i of abutments) {
      beam(at(i, -width, -5.7), at(i, width, -5.7), 1.2, 10.8, concrete);
    }
    if (road)
      for (const [i, f] of piers
        ? piers.map(([i]) => [i, i % 2 ? 1 : -1])
        : [
            [ends[0], 1],
            [ends[1], -1],
          ]) {
        if (i > axis.length - 1 - openEnds || (merge && i >= 10 && i <= 13))
          continue;
        const x = f * (width - 0.53);
        lamps.push([at(i, x * 0.65, 7.36), at(i, x * 0.65, 0.08), 7]);
        beam(at(i, x), at(i, x, 7.5), 0.17, 0.17, iron);
        beam(at(i, x, 7.5), at(i, x * 0.65, 7.5), 0.25, 0.2, concrete);
      }
  }
  // Pod Plynojemem across the Libeň approaches (IPR 1000514).
  deck(
    [
      [630.2, 4295.92, 217.75],
      [633.46, 4274.17, 219],
      [646.28, 4248.26, 220.6],
      [658.74, 4225.38, 222.5],
      [672.47, 4196.51, 224.3],
      [685.73, 4162.39, 225.8],
      [694.27, 4136.85, 226.7],
      [704.75, 4101.91, 227.45],
      [713.59, 4067.99, 228.25],
      [720.82, 4029.71, 229.1],
      [723.5, 4010.69, 230.2],
    ],
    5.25,
    2,
    {
      depth: 1.32,
      piers: [
        [0, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 0],
        [6, 0],
        [9, 0],
      ],
      bottom: -29,
    },
  );

  // Wilsonova and the northern approach to the magistrála, IPR 1000509.
  // Leave the curved Bolzanova tramway between the first two bents.
  const wilsonova = [
    stationJoint(2793.4, 0),
    [-2087.75, 2856, 209.53],
    [-2076, 2877, 209],
    [-2056.3, 2914, 208.3],
    [-2040.35, 2947.55, 207.8],
    [-2026.65, 2979.5, 207.2],
    [-2015.4, 3011.55, 206.5],
    [-2007.1, 3046.5, 206],
    [-2001.8, 3082, 205.4],
    [-1997.75, 3119, 205.4],
    [-1995.9, 3150, 203.7],
    [-1993.9, 3183, 203],
    [-1993.2, 3214, 203],
    [-1993, 3245, 202.3],
    [-1992.8, 3276, 201.5],
    [-1992.5, 3307, 200.8],
    [-1992.7, 3341, 200],
    [-1992.8, 3377, 198.7],
    [-1994.9, 3413, 197.8],
    [-1996.65, 3448, 197],
    [-1999.5, 3490, 196],
    [-2002.6, 3525, 195.19],
    [-2005, 3548, 194.65],
    [-2007.5, 3576, 194.03],
    [-2010, 3604, 193.12],
  ];
  deck(wilsonova, 9.55, 4, {
    station: true,
    merge: true,
    depth: 1.2,
    bottom: -17,
    piers: [
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    ].map((i) => [i, 0]),
  });

  // The slip roads drop from the station forecourt to street level on
  // separate grades. Keep both clear of the tram curve beneath them.
  deck(
    [
      stationJoint(2847, 18.425),
      [-2057.5, 2875, 206.03],
      [-2047.4, 2895, 205.47],
      [-2037, 2915, 204.05],
      [-2031.6, 2927, 202.8],
      [-2025.1, 2942, 201.32],
    ],
    5.5,
    3,
    {
      station: true,
      depth: 0.88,
      piers: [
        [1, 0],
        [4, 0],
      ],
    },
  );
  deck(
    [
      stationJoint(2769, -15.7),
      [-2123.8, 2822, 209.25],
      [-2105.5, 2855, 209.04],
      [-2094.2, 2875, 207.68],
      [-2083.2, 2895, 205.8],
      [-2072.6, 2915, 203.96],
      [-2062.82, 2934.56, 201.7],
    ],
    4.5,
    2,
    {
      station: true,
      depth: 1,
      piers: [
        [1, 0],
        [2, 0],
        [3, 0],
        [5, 0],
      ],
    },
  );

  // Radlická and the adjacent footbridge (IPR 1000313 and 1000683).
  deck(
    [
      [-6678.31, -496.66, 299.65],
      [-6670.08, -489.03, 299.18],
      [-6659.6, -480.89, 298.39],
      [-6648.63, -473.21, 297.59],
      [-6629.78, -462.21, 296.43],
      [-6614.27, -455.97, 295.15],
    ],
    9.4,
    4,
  );
  deck(
    [
      [-6692, -476.8, 297.78],
      [-6682.3, -463.52, 296.28],
      [-6678.2, -456.3, 295.44],
      [-6674.8, -449.1, 294.86],
      [-6671.8, -442.7, 294.28],
      [-6669.98, -434.5, 293.64],
      [-6667.4, -417, 291.5],
      [-6664.8, -396.7, 289.1],
    ],
    1.57,
    0,
  );
  // Road axes in local east, north, elevation. Short spans use IPR Mosty
  // 1000245, 1000240, 1000182, 1000222 and the mapped Dívčí hrady road.
  deck(
    [
      [-4164, -1114, 209.76],
      [-4156, -1118, 209.84],
      [-4141.27, -1125.5, 209.68],
      [-4136.7, -1128.2, 209.45],
      [-4133, -1131.6, 209.13],
    ],
    5.45,
    2,
    { depth: 0.53, ends: [1, 3] },
  );
  deck(
    [
      [-4160, -1211, 212.38],
      [-4155.2, -1211.4, 212.24],
      [-4136.6, -1212, 209.97],
      [-4131.8, -1211.5, 208.83],
      [-4128, -1210, 208.01],
    ],
    4.15,
    2,
    { depth: 0.5, ends: [1, 2] },
  );
  deck(
    [
      [-5068.56, -2345.49, 235.72],
      [-5070.78, -2352.87, 236.05],
      [-5074.97, -2361.82, 236.95],
      [-5081.12, -2371.19, 237.99],
      [-5087.24, -2379.02, 238.62],
    ],
    6,
    2,
    { ends: [1, 3] },
  );
  deck(
    [
      [-4997, -1735, 250.58],
      [-4995, -1744, 250],
      [-4990, -1766, 248.92],
      [-4988.6, -1771, 248.62],
    ],
    1.5,
    0,
  );
  deck(
    [
      [-4790.55, -414.59, 276.32],
      [-4793.6, -422.5, 276.6],
      [-4801.2, -442, 277.85],
      [-4804, -450, 278.28],
    ],
    5.65,
    2,
  );

  // Dobříšská. Extend the approach over the flattened yard terrain.
  // Offset each pair of piers to leave the diagonal rail crossing open.
  deck(
    [
      [-4205.7, -298, 201.52],
      [-4201.4, -339, 202.56],
      [-4195.3, -405, 203.86],
      [-4184.6, -461, 204.82],
      [-4171.75, -518.7, 205.56],
      [-4159.1, -571.75, 206.14],
      [-4155.5, -594, 206.33],
      [-4150, -630.4, 206.51],
      [-4144.2, -682.5, 206.55],
      [-4142, -704, 206.36],
      [-4139.3, -731, 205.82],
    ],
    13.2,
    6,
    {
      depth: 1.55,
      piers: [
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 6],
        [7, -5],
        [8, 0],
        [9, 0],
      ],
    },
  );
  // Nuselský most (1000390), including the deep metro box girder.
  deck(
    [
      [-2511.32, 371.5, 239.26],
      [-2512, 400, 239.96],
      [-2514.98, 516, 239.6],
      [-2518, 631, 238.92],
      [-2521, 746, 238],
      [-2524, 862, 236.9],
      [-2526.5, 927, 236.72],
      [-2526.4, 957, 236.46],
    ],
    13.6,
    6,
    {
      depth: 1.48,
      metro: true,
      piers: [
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 0],
      ],
    },
  );
  // K Barrandovu (1000171) follows the second tram span across the valley.
  deck(
    [
      [-4741, -2558, 236.82],
      [-4771, -2574.2, 239],
      [-4803, -2589.9, 241.05],
      [-4835, -2604, 243.2],
      [-4867, -2616.7, 245.3],
      [-4899, -2627.9, 247.36],
      [-4932, -2637.8, 249.46],
      [-4965, -2645.95, 251.5],
      [-4998, -2652.65, 253.55],
      [-5025, -2657.3, 255.06],
    ],
    12,
    4,
    {
      depth: 1.75,
      piers: [
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 0],
        [6, 0],
        [7, 0],
        [8, 0],
      ],
      bottom: -43,
    },
  );
  // Na Zlíchově carries the parallel tramway across the main railway.
  deck(
    [
      [-4026.8, -1084.74, 203.65],
      [-4030.1, -1088.64, 203.78],
      [-4059.9, -1123.8, 204.39],
      [-4065.4, -1129.4, 204.43],
    ],
    8.6,
    2,
    { tram: true, depth: 0.77 },
  );
  // Keep the planted verge off the curve connecting the two Zlíchov bridges.
  for (let z = 1132; z <= 1180; z += 3) clearance.push([-4129, 208, z]);
  // The Strakonická slip road crosses both carriageways at the south portal.
  deck(
    [
      [-3995, -1219.4, 194.65],
      [-3999.85, -1226.66, 194.87],
      [-4005.82, -1236.24, 195.08],
      [-4009.49, -1243.03, 195.18],
      [-4012.23, -1250.61, 195.25],
      [-4013.87, -1257.94, 195.34],
      [-4014.82, -1265.27, 195.44],
      [-4015, -1274, 195.55],
    ],
    4.86,
    2,
    { depth: 0.65, ends: [1, 6] },
  );
  corridorBridges(deck, beam);
  const surfaceMaterial = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  for (const { vertices, colors } of surfaces.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    mesh(g, surfaceMaterial);
  }
  return clearance;
}

// Nusle, 8.27 km. The tram street crosses at a skew to the railway.
// u follows the street, v runs across it. Each surveyed track has its
// own grade, so take the deck edge elevations from the rails themselves.
export function nusleBridge(beam, lines, lamps) {
  const p = (u, v, h) =>
    new T.Vector3(
      -2256 + 0.865 * (u - 0.32 * v) - 0.502 * v,
      h,
      -631 + 0.502 * (u - 0.32 * v) + 0.865 * v,
    );
  // Botič runs beside the tramway through the shorter opening.
  beam(p(-36, -17, 192.16), p(14, -17, 192.16), 8.7, 0.08, 0x385865);
  beam(p(-57, -17, 190.9), p(-36, -17, 192.16), 8.7, 0.08, 0x385865);
  beam(p(14, -17, 192.16), p(32, -17, 191.75), 8.7, 0.08, 0x385865);
  for (const v of [-21.35, -12.65]) {
    beam(p(-39, v, 192.34), p(11, v, 192.34), 0.48, 1.42, 0x887d6a);
    beam(p(-39, v, 193.09), p(11, v, 193.09), 0.63, 0.18, 0xb1a38c);
  }
  const girder = 0x465f60,
    flange = 0x344748,
    stone = 0x998e7c;
  const profiles = [363, 362, 361].map((id) => {
    const nodes = lines[id].map((q) => [
      0.865 * (q.z + 631) - 0.502 * (q.x + 2256),
      q.y,
    ]);
    return (v) => {
      const i = nodes.findIndex(([b]) => b >= v);
      const [a, y] = nodes[i - 1],
        [b, h] = nodes[i];
      return y + ((h - y) * (v - a)) / (b - a);
    };
  });
  const edges = [-25.3, -19.2, -13.1, -6.25];
  for (const [i, height] of profiles.entries()) {
    const left = edges[i],
      right = edges[i + 1],
      mid = (left + right) / 2;
    const point = (u, v, h) => p(u, v, height(v) + h);
    for (let v = -25; v < 17; v++) {
      beam(
        point(mid, v, -0.32),
        point(mid, v + 1, -0.32),
        (right - left) * 0.956,
        0.78,
        0x776e62,
      );
    }
    for (const u of [left + 0.45, right - 0.45]) {
      for (const [a, b] of [
        [-23, -10.65],
        [-10.65, 13],
      ]) {
        const span = (h, w, t, c) =>
          beam(point(u, a, h), point(u, b, h), w, t, c);
        span(0.15, 0.16, 1.66, girder);
        for (const y of [-0.67, 0.98]) span(y, 0.4, 0.11, flange);
        for (let v = a + 0.3; v < b; v += 1.55)
          beam(point(u, v, -0.69), point(u, v, 0.99), 0.33, 0.092, girder);
      }
    }
  }
  for (const u of [edges[0], edges[3]]) {
    const height = profiles[u === edges[0] ? 0 : 2];
    const edge = (v, y) => p(u, v, height(v) + y);
    for (let v = -24; v < 16; v += 2) {
      beam(edge(v, 0.25), edge(v + 2, 0.25), 0.65, 0.23, stone);
      beam(edge(v, 0.33), edge(v, 1.49), 0.07, 0.07, flange);
      for (const y of [0.89, 1.46])
        beam(edge(v, y), edge(v + 2, y), 0.07, 0.065, flange);
    }
  }
  for (const [v, width] of [
    [-22.8, 2],
    [-10.65, 1.3],
    [13, 2],
  ]) {
    const span = (h, w, t, c) => beam(p(-25.8, v, h), p(-5.75, v, h), w, t, c);
    span(195.15, width, 9.7, stone);
    span(199.98, width + 0.37, 0.45, 0xc0b197);
    for (const u of [-25.25, -6.3]) {
      beam(p(u, v, 191), p(u, v, 200.3), width + 0.23, width + 0.23, 0x918572);
      beam(p(u, v, 200.3), p(u, v, 200.58), width + 0.5, width + 0.5, 0xbeb39f);
    }
    for (const [i, h] of profiles.entries()) {
      const y = h(v) - 0.68;
      if (y > 200.2)
        beam(
          p(edges[i] + 0.3, v, (y + 200.15) / 2),
          p(edges[i + 1] - 0.3, v, (y + 200.15) / 2),
          width - 0.3,
          y - 200.15,
          flange,
        );
    }
  }
  // Retain the ballast where the terrain grid blends into the embankment.
  for (const [a, b] of [
    [-31, -23],
    [13, 22],
  ]) {
    for (const [i, h] of profiles.entries()) {
      const u = (edges[i] + edges[i + 1]) / 2;
      beam(
        p(u, a, h(a) - 5),
        p(u, b, h(b) - 5),
        (edges[i + 1] - edges[i]) * 0.955,
        9.93,
        stone,
      );
    }
  }
  for (const u of [-21, -11])
    for (const v of [-7, 8]) {
      beam(p(u - 0.85, v, 200.02), p(u + 0.85, v, 200.02), 0.3, 0.14, 0xffefd0);
      lamps.push([p(u, v, 199.92), p(u, v, 194.79), 5]);
    }
}
