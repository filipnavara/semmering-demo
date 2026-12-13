import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Pose the local Streets of Prague passenger rig once, then batch one
// vertex-coloured mesh per platform instead of animating dozens of rigs.
export function passengers(model, mesh, pos, prefix, random, groups, smichov) {
  // Check the actual oriented boxes for benches, posts and roof supports.
  const obstacles = [];
  const box = new T.Box3(
    new T.Vector3(-0.5, -0.5, -0.5),
    new T.Vector3(0.5, 0.5, 0.5),
  );
  for (const [kind, items] of groups.values()) {
    if (kind !== "box") continue;
    for (const [p, size, , rotation] of items) {
      if (size[0] < 0.07 && size[1] < 0.07) continue;
      obstacles.push(
        box
          .clone()
          .applyMatrix4(
            new T.Matrix4().compose(p, rotation, new T.Vector3(...size)),
          )
          .expandByScalar(0.35),
      );
    }
  }
  const mixer = new T.AnimationMixer(model.scene);
  mixer.clipAction(T.AnimationClip.findByName(model.animations, "idle")).play();
  const poses = [];
  for (let k = 0; k < 4; k++) {
    mixer.setTime(0.34 * k);
    model.scene.updateMatrixWorld(true);
    const parts = [];
    model.scene.traverse((m) => {
      if (!m.isSkinnedMesh) return;
      const g = new T.BufferGeometry(),
        p = new T.Vector3(),
        v = [];
      for (let i = 0; i < m.geometry.attributes.position.count; i++) {
        m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld);
        v.push(p.x, p.y, p.z);
      }
      g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      g.setIndex(m.geometry.index);
      g.computeVertexNormals();
      parts.push({ g, name: m.material.name });
    });
    poses.push(parts);
  }
  const pick = (a) => a[Math.floor(random() * a.length)];
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  for (const [s, x, height, length, count] of [
    [-smichov, 7, 0.91, 195, 23],
    [-smichov, -11.8, 0.91, 185, 16],
    [-prefix, 7.15, 0.91, 214, 31],
    [-prefix, -13, 0.91, 205, 20],
    [-prefix, 25.9, 0.91, 176, 15],
    [0, -7, 0.87, 137, 19],
    [0, -26, 0.87, 123, 12],
    [4570, 3.8, 0.87, 49, 4],
    [7916, 3.8, 0.87, 55, 7],
  ]) {
    const center = pos(s, x, height);
    const nearby = obstacles.filter(
      (b) => b.distanceToPoint(center) < length / 2 + 6,
    );
    const parts = [];
    for (let i = 0; i < count; i++) {
      const d = s + length * ((i + 0.72 * random()) / count - 0.5);
      const lateral = x + (random() - 0.5) * (s > 0 ? 1.9 : 5.7);
      const p = pos(d, lateral, height);
      const waist = p.clone();
      waist.y += 0.86;
      if (nearby.some((b) => b.containsPoint(waist))) continue;
      const shirt = pick([
        0x25445e, 0x596568, 0xd18c28, 0x782e38, 0x384135, 0xd7d5c9, 0x427e89,
        0x464151,
      ]);
      const outfit = {
        Skin: pick([0xb27451, 0xe3aa86, 0xd9a483, 0x895335]),
        Hair: pick([0x3f2618, 0x2d2726, 0xc0a37a, 0x867265]),
        Shirt: shirt,
        Sleeve: shirt,
        Trousers: pick([0x252731, 0x364a63, 0x563e35, 0x7b766b]),
        Shoes: 0x282426,
      };
      const yaw = random() * 2 * Math.PI;
      const h = 0.88 + random() * 0.2;
      for (const { g, name } of pick(poses)) {
        const part = g
          .clone()
          .scale(h, h, h)
          .rotateY(yaw)
          .translate(p.x, p.y, p.z);
        const colors = new Float32Array(g.attributes.position.count * 3),
          color = new T.Color(outfit[name]);
        for (let j = 0; j < colors.length; j += 3) color.toArray(colors, j);
        part.setAttribute("color", new T.BufferAttribute(colors, 3));
        parts.push(part);
      }
    }
    if (parts.length) mesh(mergeGeometries(parts), mat);
  }
}
