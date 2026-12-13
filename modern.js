import * as T from "three";
import { night } from "./night.js";
import sites from "./modern-sites.json" with { type: "json" };

// The complete survey shells, including basement faces and roof plant.
// Select by all three vertices so neighbouring buildings keep their walls.
const bounds = [
  [-2446, -2323, -2320, -2208],
  [-6540, -6385, 322, 407],
  [-6351, -6230, 336, 406],
  [-6715, -6677, 381, 418],
  [-6662, -6568, 371, 422],
  [-6766, -6724, 299, 383],
];
export function clearModern(g) {
  const { min, max } = g.boundingBox;
  const regions = bounds.filter(
    ([a, b, c, d]) => min.x < b && max.x > a && min.z < d && max.z > c,
  );
  if (!regions.length) return;
  const p = g.attributes.position,
    index = g.index;
  const keep = [];
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    const ids = [i, i + 1, i + 2].map((j) => (index ? index.getX(j) : j));
    if (
      !regions.some(([a, b, c, d]) =>
        ids.every(
          (j) =>
            p.getX(j) > a && p.getX(j) < b && p.getZ(j) > c && p.getZ(j) < d,
        ),
      )
    )
      keep.push(...ids);
  }
  g.setIndex(keep);
}

// One draw for all wall bays per site. The window mask is shared by
// reflections, blinds and night lighting, keeping the opaque spandrels dark.
function walls() {
  const m = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.night = night;
    s.vertexShader =
      "varying vec2 bayUV; varying vec3 streetPoint;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 bayUV=uv;streetPoint=position;`,
      );
    s.fragmentShader =
      "uniform float night; varying vec2 bayUV; varying vec3 streetPoint;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 t=fract(bayUV);
 float seed=fract(sin(dot(floor(bayUV),vec2(34.15,71.66)))*1289.);
 vec2 edge=min(t,1.-t);
 vec2 pane=smoothstep(vec2(.019,.046),vec2(.019,.046)+min(fwidth(bayUV)*.6,.18),edge);
 float glass=pane.x*pane.y;
 float blind=step(.73,seed)*step(.97-(seed-.73)*2.,t.y);
 float sky=.55+.23*sin(streetPoint.x*.17+streetPoint.z*.23)+.22*t.y;
 diffuseColor.rgb*=mix(vec3(.18),vec3(.46+sky+seed*.3)+blind*.85,glass);
 diffuseColor.rgb+=glass*vec3(.019,.036,.048)*sky;
 totalEmissiveRadiance+=night*glass*step(.69,seed)*vec3(.92,.56,.235)*(.19+.58*t.y);
 `,
      );
  };
  return m;
}

function kit(scene, name, material) {
  const group = new T.Group();
  group.name = name;
  scene.add(group);
  const pieces = [],
    xyz = [],
    uv = [],
    rgb = [],
    caps = [],
    colors = [],
    dummy = new T.Object3D();
  function box(x, y, z, w, h, d, c, angle = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    pieces.push([dummy.matrix.clone(), new T.Color(c)]);
  }
  function build(
    ring,
    base,
    top,
    floors,
    glass,
    trim,
    { band = 0.33, bay = 1.65, fin = 0, hole, roof = 0x868983 } = {},
  ) {
    const rings = hole ? [ring, hole] : [ring];
    const points = rings.flat();
    const vectors = rings.map((path) => path.map((p) => new T.Vector2(...p)));
    const triangles = T.ShapeUtils.triangulateShape(
      vectors[0],
      vectors.slice(1),
    );
    for (const tri of triangles)
      for (const y of [base, top]) {
        for (const i of tri) {
          caps.push(points[i][0], y, points[i][1]);
          colors.push(...new T.Color(y === top ? roof : 0x575958).toArray());
        }
      }
    let u = 0;
    for (const path of rings)
      for (let i = 0; i < path.length; i++) {
        const [x, z] = path[i],
          [X, Z] = path[(i + 1) % path.length],
          dx = X - x,
          dz = Z - z;
        const len = Math.hypot(dx, dz),
          angle = Math.atan2(-dz, dx),
          n = Math.max(1, Math.round(len / bay));
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1],
        ]) {
          xyz.push(x + a * dx, base + b * (top - base), z + a * dz);
          uv.push(u + a * n, b * floors);
          rgb.push(...new T.Color(glass).toArray());
        }
        u += n;
        const strip = (y, h, d, c) =>
          box((x + X) / 2, y, (z + Z) / 2, len + 0.13, h, d, c, angle);
        for (let j = 0; j <= floors; j++) {
          const y = base + ((top - base) * j) / floors;
          strip(y, j === floors ? Math.max(0.5, band) : band, 0.42, trim);
        }
        if (fin)
          for (let j = 0; j < n; j++) {
            box(
              x + (dx * j) / n,
              (base + top) / 2,
              z + (dz * j) / n,
              fin,
              top - base,
              0.48,
              trim,
              angle,
            );
          }
      }
  }
  function lettering(text, x, y, z, width, height, angle) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#242d30";
    ctx.fillRect(0, 0, 1024, 96);
    ctx.font = "bold 72px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff6de";
    ctx.fillText(text, 512, 74, 975);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x777777 }),
    );
    sign.position.set(x, y, z);
    sign.rotation.y = angle;
    group.add(sign);
  }
  function plant(x, y, z, angle = 0) {
    box(x, y + 0.78, z, 8, 1.56, 4.7, 0x939994, angle);
    for (let i = -3; i <= 3; i += 3)
      box(
        x + i * Math.cos(angle),
        y + 1.62,
        z - i * Math.sin(angle),
        2,
        0.15,
        3.8,
        0x475354,
        angle,
      );
  }
  function finish() {
    const blocks = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshLambertMaterial(),
      pieces.length,
    );
    pieces.forEach(([m, c], i) => {
      blocks.setMatrixAt(i, m);
      blocks.setColorAt(i, c);
    });
    group.add(blocks);
    for (const [positions, col, mat] of [
      [xyz, rgb, material],
      [
        caps,
        colors,
        new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
      ],
    ]) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
      if (positions === xyz)
        g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      group.add(new T.Mesh(g, mat));
    }
    for (const child of group.children)
      child.castShadow = child.receiveShadow = true;
  }
  return { box, build, plant, finish, lettering };
}

export function modernLandmarks(scene) {
  const glass = walls();
  {
    const { box, build, plant, finish, lettering } = kit(
      scene,
      "Nová budova Národního muzea",
      glass,
    );
    const charcoal = 0x292f33,
      bronze = 0x716655,
      limestone = 0xd4c9b2;
    // Prager's elevated ring leaves the old exchange visible through the roof.
    build(sites.exchange, 208, 229, 4, 0x31434b, limestone, {
      bay: 3.75,
      fin: 1.04,
      band: 1.5,
      roof: 0xbab9ad,
    });
    build(sites.foyer, 209, 230, 4, 0x365764, bronze, {
      band: 0.52,
      fin: 0.14,
    });
    build(sites.hall, 229.9, 238.7, 2, 0x293f4d, charcoal, {
      bay: 1.35,
      fin: 0.12,
      band: 0.84,
    });
    for (const pier of [sites.pierA, sites.pierB, sites.pierC, sites.pierD]) {
      const [[x, z], [X, Z], [u, v]] = pier;
      box(
        (x + u) / 2,
        222,
        (z + v) / 2,
        Math.hypot(X - x, Z - z),
        29,
        Math.hypot(u - X, v - Z),
        charcoal,
        Math.atan2(z - Z, X - x),
      );
    }
    build(sites.crown, 235.4, 244, 2, 0x385865, charcoal, {
      band: 1.22,
      fin: 0.105,
      hole: sites.opening,
      roof: 0x767a79,
    });
    const angle = 0.73;
    box(-2387, 229.4, -2276, 27, 0.85, 19, 0x547481, angle);
    for (let i = -12; i <= 12; i += 2)
      box(
        -2387 + i * Math.cos(angle),
        229.94,
        -2276 - i * Math.sin(angle),
        0.19,
        0.25,
        19,
        0xc0c6c1,
        angle,
      );
    for (const [x, z] of [
      [-2422, -2260],
      [-2403, -2240],
      [-2371, -2299],
    ])
      plant(x, 244, z, angle);
    // The sheltered glass lobby and canopy beneath the lifted west facade.
    const front = -2.303;
    const lobby = (u, v, h, w, H, d, color) =>
      box(
        -2417 + 0.667 * u - 0.745 * v,
        h,
        -2250 - 0.745 * u - 0.667 * v,
        w,
        H,
        d,
        color,
        front,
      );
    lobby(0, 0, 217.1, 29, 8, 0.6, 0x293d45);
    for (let i = -14; i <= 14; i += 2)
      lobby(i, 0.38, 217.1, 0.145, 8, 0.3, bronze);
    lobby(0, 1.9, 218.15, 30, 0.5, 4.6, charcoal);
    lobby(0, 1.9, 218.4, 30, 0.1, 4.6, 0xc0b596);
    for (let i = -12; i <= 12; i += 6)
      lobby(i, 3.8, 215.4, 0.21, 5.4, 0.21, charcoal);
    lettering(
      "N Á R O D N Í   M U Z E U M",
      -2425.87,
      239.7,
      -2242.86,
      20,
      1.27,
      front,
    );
    box(-2428, 227, -2240, 1.18, 30, 1.18, 0x535454, angle);
    finish();
  }
  {
    const { box, build, plant, finish, lettering } = kit(
      scene,
      "Waltrovka · Aviatica, Dynamica, Mechanica, Walter",
      glass,
    );
    const silver = 0xd4d8d6,
      white = 0xe6e1d7;
    build(sites.aviatica, 279, 299, 5, 0x335365, silver, { band: 0.57 });
    for (const ring of [sites.terrace, sites.eastWing])
      build(ring, 299, 304, 1, 0x375667, silver, { band: 0.57 });
    build(sites.dynamica, 276, 304, 7, 0x30596a, white, { band: 0.7 });
    for (const [path, y] of [
      [sites.aviaticaWest, 316],
      [sites.aviaticaEast, 320],
      [sites.dynamicaTower, 320],
    ]) {
      const base = path === sites.dynamicaTower ? 304 : 299;
      build(path, base, y, Math.round((y - base) / 4), 0x2d5063, silver, {
        band: 0.54,
        fin: 0.085,
      });
    }
    build(sites.mechanica1, 282, 314, 8, 0x324855, white, {
      bay: 3.05,
      fin: 0.52,
      band: 0.81,
    });
    build(sites.mechanica2, 281, 313, 8, 0x384e58, white, {
      bay: 3.05,
      fin: 0.52,
      band: 0.81,
    });
    build(sites.walter, 282, 310, 7, 0x344653, 0xc7b69a, {
      bay: 2.55,
      fin: 0.35,
      band: 1.17,
    });
    for (const [x, z, y] of [
      [-6274, 387, 320],
      [-6503, 390, 316],
      [-6431, 384, 320],
      [-6312, 377, 304],
      [-6244, 372, 304],
      [-6617, 388, 314],
      [-6646, 395, 314],
      [-6583, 397, 314],
      [-6746, 330, 313],
      [-6696, 398, 310],
    ])
      plant(x, y, z, -0.11);
    // Recessed entrance bays along the station-facing side of the square.
    for (const [x, z, title] of [
      [-6615, 401.2, "M E C H A N I C A   1"],
      [-6697, 415.9, "W A L T E R"],
    ]) {
      box(x, 288.8, z, 15, 5, 1.6, 0x30414a, -0.105);
      box(x, 291.1, z + 1, 17, 0.46, 4, 0xb7bdba, -0.105);
      lettering(title, x - 0.18, 291.95, z + 1.25, 15, 1.4, -0.105);
      for (let j = -6; j <= 6; j += 2)
        box(
          x + j,
          288.7,
          z + 0.85 + 0.105 * j,
          0.16,
          4.4,
          0.24,
          silver,
          -0.105,
        );
    }
    for (let i = 0; i < 5; i++)
      box(-6479 + 6 * i, 299.6, 335, 5.6, 1.2, 8, 0x57727a);
    finish();
  }
}
