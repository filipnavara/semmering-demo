import * as T from "three";

// Materials share this uniform, including the river's reflected scene.
export const night = { value: 0 };

export function nightLighting(scene, cars, lamps, electric) {
  const group = new T.Group();
  scene.add(group);
  group.visible = false;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.055, 0.94],
    [0.13, 0.42],
    [0.34, 0.14],
    [0.68, 0.04],
    [1, 0],
  ])
    gradient.addColorStop(r, `rgba(255,255,255,${a})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const glow = new T.CanvasTexture(canvas);
  function halo(parent, p, color, size) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.position.copy(p);
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
  }
  const tail = [];
  for (const f of [-1, 1]) {
    tail.push(
      halo(electric[0], new T.Vector3(f * 0.86, 1.57, 13.09), 0xffe6ad, 2.4),
      halo(electric[2], new T.Vector3(f * 0.86, 1.57, 13.09), 0xff2511, 1.6),
    );
    tail.push(
      halo(cars[1], new T.Vector3(f * 0.945, 1.51, -6.91), 0xff2511, 1.6),
    );
    tail.push(
      halo(cars[0], new T.Vector3(f * 0.945, 1.51, 6.91), 0xffe6ad, 2.4),
    );
  }
  const poolMap = new T.CanvasTexture();
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = poolCanvas.height = 128;
  const paint = poolCanvas.getContext("2d");
  const pool = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
  pool.addColorStop(0, "#ffffffaa");
  pool.addColorStop(0.55, "#ffffff46");
  pool.addColorStop(1, "#ffffff00");
  paint.fillStyle = pool;
  paint.fillRect(0, 0, 128, 128);
  poolMap.image = poolCanvas;
  poolMap.needsUpdate = true;
  const pools = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: poolMap,
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: 0xffbd71,
      transparent: true,
      opacity: 0.49,
    }),
    lamps.length,
  );
  const bulbs = new T.InstancedMesh(
    new T.SphereGeometry(0.15, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffefbf }),
    lamps.length,
  );
  const dummy = new T.Object3D();
  lamps.forEach(([pos, floor, width], i) => {
    bulbs.setMatrixAt(i, dummy.matrix.makeTranslation(pos));
    halo(group, pos, 0xffd485, width < 1 ? 3 : 5.6);
    dummy.position.copy(floor);
    dummy.rotation.x = -Math.PI / 2;
    dummy.scale.set(width, width, 1);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
  });
  group.add(pools, bulbs);
  const flood = new T.PointLight(0xffcc88, 0, 62, 1.65);
  flood.position.set(-2368, 219, -2350);
  const beam = new T.SpotLight(0xffdfae, 0, 84, 0.31, 0.64, 1.55);
  scene.add(beam, beam.target, flood);
  return (s, pos, darkness) => {
    const enabled = night.value === 1;
    group.visible = enabled;
    for (const sprite of tail) sprite.visible = enabled;
    flood.intensity = enabled ? 590 : 0;
    beam.position.copy(pos(s + 7, 0, 2.15));
    beam.target.position.copy(pos(s + 31, 0, 0.4));
    beam.intensity = enabled ? 560 * (1 - darkness) : 0;
  };
}
