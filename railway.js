import { junctions, tieRange } from "./turnouts.js";
import * as T from "three";

// A mipmapped ballast bed keeps the gravel and rail
// shadows legible as the individual timbers recede into the distance.
function gravel(random) {
  const size = 512;
  const pixels = new Uint8ClampedArray(size * size * 4);
  // Periodic Voronoi cells give each stone an angular rim and a lit face.
  const cells = 96;
  const seeds = Array.from({ length: cells * cells }, () => [
    random(),
    random(),
    random(),
  ]);
  function stone(u, v) {
    let best = Infinity,
      second = Infinity,
      light = 0,
      hue = 0;
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++)
      for (let k = Math.floor(u) - 1; k <= Math.floor(u) + 1; k++) {
        const [a, b, tone] =
          seeds[((j + cells) % cells) * cells + ((k + cells) % cells)];
        const dx = k + a - u,
          dy = j + b - v,
          r = dx * dx + dy * dy;
        if (r < best) {
          second = best;
          best = r;
          light = 0.74 + 0.62 * tone + 0.24 * (dx + dy);
          hue = tone - 0.5;
        } else second = Math.min(second, r);
      }
    // Each stone keeps its own tint: cool granite, with a few warm or dark.
    return [
      [124 + 24 * hue, 123 + 8 * hue, 121 - 22 * hue],
      light * (second - best < 0.08 ? 0.62 : 1),
    ];
  }
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / size - 0.5;
    const [tint, face] = stone(
      (x + 0.5) * cells,
      (Math.floor(i / size) * cells) / size,
    );
    const shade =
      (0.55 + 0.45 * Math.min(1, Math.abs(x) * 4)) *
      (0.86 + 0.28 * random()) *
      face *
      (1 - 0.32 * Math.exp(-(((Math.abs(x) - 0.172) / 0.03) ** 2)));
    const grey = random() * 22;
    pixels.set([...tint.map((c) => (c + grey) * shade), 255], 4 * i);
  }
  const tex = new T.DataTexture(new Uint8Array(pixels.buffer), size, size);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function buildRailway(scene, lines, beam, random, route) {
  const bed = new T.MeshLambertMaterial({
    map: gravel(random),
    side: T.DoubleSide,
  });
  // Polished steel: the rail heads pick up the sky from the environment map.
  const steel = new T.MeshStandardMaterial({
    color: 0xd8dbdd,
    metalness: 1,
    roughness: 0.3,
    side: T.DoubleSide,
  });
  const rust = new T.MeshLambertMaterial({
    color: 0x553b2f,
    side: T.DoubleSide,
  });
  const batches = new Map();
  const switches = junctions(lines, beam, route);
  function ribbon(
    key,
    material,
    a,
    b,
    acrossA,
    acrossB,
    section,
    start,
    end,
    centre,
  ) {
    const k = key + material.id;
    if (!batches.has(k))
      batches.set(k, { material, position: [], uv: [], index: [] });
    const { position, uv, index } = batches.get(k);
    let i = position.length / 3;
    for (const [x, y, u] of section) {
      const ax = centre ? centre.x + (x - centre.x) * centre.a : x;
      const bx = centre ? centre.x + (x - centre.x) * centre.b : x;
      position.push(
        a.x + ax * acrossA.x,
        a.y + y,
        a.z + ax * acrossA.z,
        b.x + bx * acrossB.x,
        b.y + y,
        b.z + bx * acrossB.z,
      );
      uv.push(u, start / 4, u, end / 4);
      if (u > 0) index.push(i - 2, i, i - 1, i - 1, i, i + 1);
      i += 2;
    }
  }
  const up = new T.Vector3(0, 1, 0);
  // Shared section vertices keep the two rails continuous through curved segments.
  for (const line of lines) {
    const across = line.map((p, i) =>
      line[Math.min(i + 1, line.length - 1)]
        .clone()
        .sub(line[Math.max(i - 1, 0)])
        .cross(up)
        .normalize(),
    );
    const pair = switches.get(line);
    if (pair[0].normal) across[0] = pair[0].normal;
    if (pair[1].normal)
      across[line.length - 1] = pair[1].normal.clone().negate();
    function bladeWidth(d) {
      const t = Math.min(
        pair[0].diverging ? d : 99,
        pair[1].diverging ? pair[1].total - d : 99,
      );
      return 0.15 + 0.85 * T.MathUtils.smoothstep(t, 0, 6);
    }
    let station = 0,
      sleeper = 0.32;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        L = b.distanceTo(a);
      if (L < 0.001) continue;
      const key = Math.floor(a.x / 180) + "," + Math.floor(a.z / 180) + ":";
      const section = (mat, profile, x) =>
        ribbon(
          key,
          mat,
          a,
          b,
          across[i - 1],
          across[i],
          profile,
          station,
          station + L,
          x ? { x, a: bladeWidth(station), b: bladeWidth(station + L) } : null,
        );
      section(bed, [
        [-2.25, -0.65, 0],
        [-1.62, 0.16, 0.13],
        [1.62, 0.16, 0.87],
        [2.25, -0.65, 1],
      ]);
      for (const x of [-0.755, 0.755]) {
        section(
          rust,
          [
            [x - 0.074, 0.276, 0],
            [x - 0.025, 0.31, 0.25],
            [x - 0.025, 0.399, 0.5],
            [x + 0.025, 0.399, 0.6],
            [x + 0.025, 0.31, 0.75],
            [x + 0.074, 0.276, 1],
          ],
          x,
        );
        section(
          steel,
          [
            [x - 0.043, 0.396, 0],
            [x - 0.038, 0.452, 0.3],
            [x + 0.038, 0.452, 0.7],
            [x + 0.043, 0.396, 1],
          ],
          x,
        );
      }
      for (; sleeper < station + L; sleeper += 0.66) {
        const t = (sleeper - station) / L;
        const p = a.clone().lerp(b, t);
        p.y += 0.212;
        const right = across[i - 1].clone().lerp(across[i], t);
        const range = tieRange(pair, sleeper, p, right);
        if (!range) continue;
        const v = 0.78 + 0.33 * random();
        beam(
          p.clone().addScaledVector(right, range[0]),
          p.clone().addScaledVector(right, range[1]),
          0.236,
          0.135,
          new T.Color(
            range[1] - range[0] === 2.58 ? 0xb6a08b : 0x58493e,
          ).multiplyScalar(v),
          range[1] - range[0] === 2.58 ? "sleeper" : "box",
        );
      }
      station += L;
    }
  }
  for (const { material, position, uv, index } of batches.values()) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, material);
    m.receiveShadow = true;
    m.castShadow = material !== bed;
    scene.add(m);
  }
}

// The top face of each instanced sleeper runs along the texture's V axis.
// Bake the plates and bolts into the mip chain to avoid tiny distant meshes.
export function sleeperMaterial() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 640;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#aaa299";
  ctx.fillRect(0, 0, 64, 640);
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = "rgba(52,36,26," + (0.09 + (i % 5) * 0.03) + ")";
    ctx.fillRect((i * 37) % 64, (i * 133) % 640, 1, 55 + ((i * 19) % 180));
  }
  for (const side of [-1, 1]) {
    const y = 320 + (side * 0.755 * 640) / 2.598;
    ctx.fillStyle = "#4a423b";
    ctx.fillRect(3, y - 45, 58, 90);
    ctx.fillStyle = "#6a6158";
    ctx.fillRect(5, y - 42, 54, 84);
    for (const f of [-1, 1])
      for (const x of [15, 49]) {
        ctx.fillStyle = "#302d29";
        ctx.beginPath();
        ctx.arc(x, y + f * 30, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#9f9588";
        ctx.fillRect(x - 4, y + f * 30 - 5, 8, 9);
        ctx.fillStyle = "#d0c4ae";
        ctx.fillRect(x - 4, y + f * 30 - 5, 8, 2);
      }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshLambertMaterial({ map });
}
