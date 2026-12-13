import * as T from "three";
import { coach, plate } from "./railcar.js";

// Škoda 471: three 26.4 m vehicles, 2.82 m wide, 4.635 m above rail.
export const spacing = 26.4;
const blue = 0x164477,
  sky = 0x289ace,
  white = 0xe6e9e5,
  rubber = 0x202a34,
  steel = 0x66707a,
  yellow = 0xf5c437;
export function cityElefant(
  scene,
  mesh,
  destinations = ["S2  Praha hl.n.", "S7  Beroun"],
) {
  const displays = [];
  const cars = [471, 71, 971].map((type) => {
    const power = type === 471,
      cab = type !== 71;
    const { root, add, box, glass, finish } = coach(scene, mesh, 9.3);
    root.name = String(type).padStart(3, "0");
    function sign(text, x, y, z, rotation, w, h, bg, fg) {
      const label = plate(text, w, h, bg, fg);
      label.position.set(x, y, z);
      label.rotation.y = rotation;
      root.add(label);
      return label;
    }
    function display(x, y, z, rotation) {
      const labels = destinations.map((text) => {
        const label = sign(
          text,
          x,
          y,
          z,
          rotation,
          1.48,
          0.24,
          "#111914",
          "#ffcf54",
        );
        label.material.emissiveMap = label.material.map;
        label.material.emissive.setScalar(0.85);
        return label;
      });
      displays.push(labels);
    }
    // A continuous skin with a tapered, raked cab, rounded shoulders and
    // horizontal paint bands. Each ring specifies height, half-width and nose.
    const rings = [
      [0.48, 1.18, 12.27, steel],
      [0.74, 1.37, 12.64, blue],
      [1.04, 1.41, 12.84, blue],
      [1.18, 1.41, 12.91, white],
      [1.31, 1.41, 12.94, sky],
      [2.23, 1.41, 12.9, sky],
      [2.4, 1.41, 12.88, white],
      [2.97, 1.41, 12.68, white],
      [3.02, 1.41, 12.66, blue],
      [3.91, 1.41, 12.27, blue],
      [4.04, 1.38, 12.2, white],
      [4.27, 1.29, 12.05, white],
      [4.52, 1.03, 11.86, steel],
      [4.635, 0.73, 11.72, steel],
    ];
    function ring([y, w, z]) {
      if (!cab) z = 12.91;
      const r = cab ? 0.42 : 0.09;
      return [
        [-w, y, -12.91],
        [w, y, -12.91],
        [w, y, z - r],
        [w - r * 0.33, y, z - r * 0.22],
        [w - r, y, z],
        [-w + r, y, z],
        [-w + r * 0.33, y, z - r * 0.22],
        [-w, y, z - r],
      ];
    }
    for (let i = 1; i < rings.length; i++) {
      const lo = ring(rings[i - 1]),
        hi = ring(rings[i]),
        points = [];
      for (let j = 0; j < lo.length; j++) {
        const k = (j + 1) % lo.length;
        points.push(...lo[j], ...hi[j], ...hi[k], ...lo[j], ...hi[k], ...lo[k]);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      g.computeVertexNormals();
      add(g, 0, 0, 0, rings[i][3]);
    }
    box(0, 4.604, cab ? -0.6 : 0, 1.48, 0.068, cab ? 24.62 : 25.82, steel);
    box(0, 0.62, 0, 2.38, 0.35, 25.4, rubber);
    for (const f of [-1, 1]) {
      const angle = (f * Math.PI) / 2;
      for (const z of [-8.05, 8.05]) {
        box(f * 1.418, 1.69, z, 0.042, 2.28, 1.73, white);
        for (const leaf of [-1, 1]) {
          const u = z + leaf * 0.414;
          box(f * 1.443, 1.69, u, 0.025, 2.19, 0.802, sky);
          box(f * 1.46, 1.974, u, 0.026, 1.06, 0.59, rubber);
          box(f * 1.477, 1.974, u, 0.015, 0.97, 0.51, glass);
          box(f * 1.471, 1.39, z + leaf * 0.72, 0.025, 0.085, 0.085, yellow);
        }
        box(f * 1.45, 0.54, z, 0.14, 0.08, 1.8, steel);
        sign(
          "2",
          f * 1.428,
          2.55,
          z * 0.86,
          angle,
          0.29,
          0.31,
          "#ecedeb",
          "#18395a",
        );
      }
      for (let i = -4; i <= 4; i++) {
        const z = 1.48 * i;
        for (const h of [1.77, 3.47]) {
          box(f * 1.42, h, z, 0.037, 0.812, 1.33, rubber, 0.018);
          box(f * 1.442, h, z, 0.018, 0.732, 1.25, glass);
          box(f * 1.457, h + 0.195, z, 0.016, 0.025, 1.25, steel);
        }
      }
      box(f * 1.31, 0.62, 0, 0.14, 0.46, 13.7, blue);
      sign(
        "ČD",
        f * 1.427,
        2.64,
        -3.9,
        angle,
        0.81,
        0.39,
        "#e6e9e5",
        "#163760",
      );
      sign(
        "CityElefant",
        f * 1.427,
        2.64,
        3.9,
        angle,
        1.98,
        0.33,
        "#e6e9e5",
        "#1e5681",
      );
      display(f * 1.429, 2.64, 0, angle);
      if (power) box(f * 1.42, 3.966, 0, 0.025, 0.085, 13.65, yellow);
      for (const z of [-11.87, -10.51, -9.41, 9.41, 10.51, 11.87]) {
        if (cab && z > 10) continue;
        if (power && z < 0) {
          for (let j = 0; j < 11; j++)
            box(f * 1.42, 1.7 + j * 0.126, z, 0.026, 0.076, 0.96, steel);
        } else box(f * 1.426, 2.44, z, 0.036, 0.89, 0.88, glass);
      }
      if (cab) {
        box(f * 1.422, 2.88, 10.61, 0.032, 2.22, 1.05, blue);
        box(f * 1.45, 3.12, 10.61, 0.026, 0.81, 0.65, glass);
        box(f * 1.427, 3.14, 11.53, 0.036, 1.04, 0.71, glass);
        box(f * 1.44, 2.38, 10.23, 0.04, 0.05, 0.22, white);
      }
      for (const z of [-9.5, 9.5]) {
        box(f * 1.11, 0.48, z, 0.32, 0.4, 3.58, rubber);
        for (const axle of [z - 1.23, z + 1.23]) {
          for (const [x, r, c] of [
            [0.76, 0.445, steel],
            [0.88, 0.37, rubber],
            [1.225, 0.17, steel],
          ]) {
            add(
              new T.CylinderGeometry(r, r, 0.16, 18).rotateZ(Math.PI / 2),
              x * f,
              0.445,
              axle,
              c,
            );
          }
        }
      }
      box(f * 0.67, 4.65, -0.55, 0.06, 0.045, 17.4, 0x93989b);
      if (!cab || f < 0) {
        box(0, 2.49, f * 13.04, 1.72, 3.31, 0.36, rubber);
        for (let i = 0; i < 4; i++)
          box(0, 2.49, f * (12.96 + i * 0.071), 1.81, 3.43, 0.037, 0x40464b);
      }
    }
    if (cab) {
      // Front glazing follows the slope of the blue cab mask.
      const face = (y, z, w, h, color, tilt = -0.399) =>
        add(new T.BoxGeometry(w, h, 0.056).rotateX(tilt), 0, y, z, color);
      face(2.94, 12.696, 2.12, 1.63, blue);
      face(3.12, 12.65, 2.04, 1.21, rubber);
      face(3.12, 12.69, 1.92, 1.065, glass);
      face(1.13, 12.967, 2.11, 0.195, yellow, 0);
      face(1.88, 12.961, 2.1, 1.22, blue, 0);
      display(0, 2.24, 13.007, 0);
      sign("ČD", 0, 1.76, 13.009, 0, 0.71, 0.36, "#164477", "#ffffff");
      sign(
        power ? "471 066" : "971 066",
        0,
        1.395,
        13.01,
        0,
        0.72,
        0.15,
        "#164477",
        "#ffffff",
      );
      for (const f of [-1, 1]) {
        add(
          new T.BoxGeometry(0.035, 0.77, 0.04).rotateZ(0.69).rotateX(-0.399),
          f * 0.46,
          3.04,
          12.776,
          rubber,
        );
        box(f * 0.86, 1.57, 13.007, 0.39, 0.39, 0.095, rubber, true);
        const lens = mesh(
          new T.CircleGeometry(0.139, 24),
          new T.MeshBasicMaterial({ color: power ? 0xfff4b4 : 0xff2916 }),
          root,
          false,
        );
        lens.position.set(f * 0.86, 1.57, 13.06);
      }
      box(0, 3.95, 12.29, 0.29, 0.29, 0.18, power ? 0xfff8de : rubber, true);
      box(0, 0.86, 13, 0.44, 0.29, 0.42, rubber);
    }
    // Rooftop ventilation, insulators and single-arm current collector.
    for (const z of [-10.36, 9.18]) {
      if (power && z < 0) continue;
      box(0, 4.65, z, 1.62, 0.16, 2.45, 0x959b9c, 0.06);
      for (let j = -5; j <= 5; j++)
        box(0, 4.74, z + j * 0.176, 1.27, 0.028, 0.082, 0x40464a);
    }
    if (power) {
      for (const f of [-1, 1]) {
        box(f * 0.53, 4.79, -9.64, 0.12, 0.27, 2.4, 0x835032);
        for (const [a, b, y, h] of [
          [-8.5, -10.36, 4.89, 5.25],
          [-10.36, -8.84, 5.25, 5.59],
        ]) {
          add(
            new T.BoxGeometry(0.046, 0.048, Math.hypot(b - a, h - y)).rotateX(
              -Math.atan2(h - y, b - a),
            ),
            f * 0.33,
            (h + y) / 2,
            (a + b) / 2,
            0xa83922,
          );
        }
      }
      box(0, 5.61, -8.84, 1.6, 0.083, 0.15, rubber);
    }
    return finish();
  });
  return {
    cars,
    setLine(line) {
      for (const [s2, s7] of displays) {
        s2.visible = line === "S2";
        s7.visible = !s2.visible;
      }
    },
  };
}
