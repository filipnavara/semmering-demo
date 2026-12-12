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

// Radlická and the adjacent curved pedestrian crossing at Jinonice.
// World east, north and road elevations from IPR 1000313 and 1000683.
export function jinonice(beam, mesh) {
  const asphalt = 0x5b5e61,
    concrete = 0xaea99d,
    iron = 0x41545a,
    paint = 0xeee9d9;
  function deck(path, width, road) {
    const axis = path.map(([x, y, z]) => new T.Vector3(x, z, -y));
    const cross = axis.map((p, i) =>
      axis[Math.min(axis.length - 1, i + 1)]
        .clone()
        .sub(axis[Math.max(0, i - 1)])
        .cross(new T.Vector3(0, 1, 0))
        .normalize(),
    );
    const at = (i, x, y = 0) =>
      axis[i]
        .clone()
        .addScaledVector(cross[i], x)
        .add(new T.Vector3(0, y, 0));
    const layers = new Map(),
      depth = road ? 1.12 : 0.45;
    const panel = (color, a, b, c, d) => {
      if (!layers.has(color)) layers.set(color, []);
      layers.get(color).push(a, b, c, a, c, d);
    };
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
        line(x, 0.045, 0.32, 0.25, concrete);
        for (const y of [0.56, 1.14]) line(x, y, 0.078, 0.079, iron);
        for (let j = 0; j < n; j++) {
          const p = at(i - 1, x).lerp(at(i, x), j / n);
          beam(p, p.clone().add(new T.Vector3(0, 1.17, 0)), 0.083, 0.083, iron);
        }
        if (road) {
          strip(f * 6.82, side, 0.14, 0xbfb8ab);
          line(f * 6.85, 0.068, 0.14, 0.155, concrete);
          strip(f * 6.55, f * 6.68, 0.041, paint);
          strip(f * 0.08, f * 0.2, 0.04, paint);
          for (let j = 0; j < n; j += 3)
            strip(f * 3.32, f * 3.47, 0.04, paint, j / n, (j + 1) / n);
        }
      }
    }
    for (const [color, faces] of layers) {
      const g = new T.BufferGeometry().setFromPoints(faces);
      g.computeVertexNormals();
      mesh(g, new T.MeshLambertMaterial({ color, side: T.DoubleSide }));
    }
    for (const i of [1, axis.length - 2]) {
      beam(at(i, -width, -5.7), at(i, width, -5.7), 1.2, 10.8, concrete);
      if (road) {
        const x = i === 1 ? 8 : -8;
        beam(at(i, x), at(i, x, 7.5), 0.17, 0.17, iron);
        beam(at(i, x, 7.5), at(i, x * 0.65, 7.5), 0.25, 0.2, concrete);
      }
    }
  }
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
    true,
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
    false,
  );
}
