import * as T from "three";

// Origin at the middle of the front elevation. Local +Z runs towards
// the stage house. Dimensions and orientation from the IPR building shell.
const east = -2355.05,
  north = 2338.55,
  angle = Math.atan2(0.676, 0.737);
export function omitOperaShell(g) {
  const p = g.attributes.position;
  g.computeBoundingBox();
  if (
    !g.boundingBox.intersectsBox(
      new T.Box3(
        new T.Vector3(-2378, 200, -2358),
        new T.Vector3(-2294, 245, -2275),
      ),
    )
  )
    return;
  const faces = [];
  for (let i = 0; i < p.count; i += 3) {
    const dx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 - east;
    const dz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 + north;
    const x = dx * Math.cos(angle) - dz * Math.sin(angle);
    const z = dx * Math.sin(angle) + dz * Math.cos(angle);
    if (Math.abs(x) > 21 || z < -6 || z > 68) faces.push(i, i + 1, i + 2);
  }
  g.setIndex(faces);
}

export function stateOpera(scene) {
  const group = new T.Group();
  group.name = "Státní opera Praha";
  group.position.set(east, 210, -north);
  group.rotation.y = angle;
  scene.add(group);
  const stone = 0xe0bb85,
    trim = 0xf5dfb2,
    base = 0xb9986e,
    dark = 0x725942,
    bronze = 0x4c4940,
    slate = 0x616969,
    glass = 0x233440,
    gold = 0xc89b50;
  const cube = new T.BoxGeometry(),
    shaft = new T.CylinderGeometry(0.43, 0.5, 1, 12),
    ball = new T.SphereGeometry(0.5, 10, 7);
  const batches = new Map(),
    dummy = new T.Object3D();
  const place = (geo, x, y, z, w, h, d, color, rz = 0, rx = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, 0, rz);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!batches.has(geo)) batches.set(geo, []);
    batches.get(geo).push([dummy.matrix.clone(), new T.Color(color)]);
  };
  const box = (...args) => place(cube, ...args),
    oval = (...args) => place(ball, ...args);
  // The same window bay faces the plaza or either side street.
  function bay(x, y, z, w, h, side = 0) {
    const block = (u, v, d, a, b, t, c) =>
      side
        ? box(x + d * side, y + v, z + u, t, b, a, c)
        : box(x + u, y + v, z - d, a, b, t, c);
    const arch = (d, a, c) =>
      side
        ? oval(x + d * side, y + h - w / 2, z, 0.17, a, a, c)
        : oval(x, y + h - w / 2, z - d, a, a, 0.17, c);
    const H = h - w / 2;
    arch(0.08, w + 0.44, trim);
    block(0, H / 2, 0.095, w + 0.44, H, 0.24, trim);
    arch(0.24, w, glass);
    block(0, H / 2, 0.24, w, H, 0.12, glass);
    block(0, h * 0.5, 0.34, 0.085, h, 0.09, dark);
    block(0, H - 0.12, 0.34, w, 0.12, 0.1, dark);
    block(0, 0, 0.24, w + 0.68, 0.22, 0.52, trim);
  }
  // Entrance wings, auditorium, scenery tower and loading annex.
  box(0, 6.1, 3.55, 39.2, 17.8, 7.1, stone);
  box(0, 6.12, 22.55, 30.6, 18.3, 31.1, stone);
  box(-0.5, 9, 47.95, 37.5, 23, 20.1, stone);
  box(-0.5, 9, 60, 23.1, 23, 5.4, base);
  box(-0.5, 9, 64.7, 8, 23, 4.8, stone);
  for (const [x, w, z, d, h] of [
    [0, 39.2, 3.55, 7.1, 15],
    [0, 30.6, 22.55, 31.1, 15.3],
    [-0.5, 37.5, 47.95, 20.1, 20.5],
    [-0.5, 23.1, 60, 5.4, 20.5],
  ]) {
    box(x, 2, z, w + 0.14, 7.6, d + 0.14, base);
    for (const [y, t, out, c] of [
      [1, 0.45, 0.56, dark],
      [5.7, 0.26, 0.38, trim],
      [6.05, 0.25, 0.7, trim],
      [h - 2.4, 0.22, 0.4, base],
      [h - 0.52, 0.18, 0.52, trim],
      [h - 0.2, 0.36, 0.95, trim],
      [h + 0.05, 0.19, 1, slate],
    ])
      box(x, y, z, w + out, t, d + out, c);
    for (let i = 0; i < 9; i++)
      box(x, 1.3 + i * 0.48, z, w + 0.2, 0.052, d + 0.2, 0x927756);
  }
  for (const s of [-1, 1]) {
    bay(s * 15.25, 1.45, -0.08, 1.52, 3.25);
    bay(s * 15.25, 6.8, -0.08, 1.82, 4.35);
    for (const f of [-1, 1])
      box(s * 15.25 + f, 11.86, -0.38, 2.38, 0.22, 0.8, trim, -f * 0.41);
    for (const x of [11.1, 18.92]) box(s * x, 10.4, -0.14, 0.81, 8, 0.35, trim);
    for (const [x, z, n, step] of [
      [s * 19.6, 1.78, 2, 3.55],
      [s * 15.3, 8.94, 9, 3.38],
      [s * 18.75 - 0.5, 39.84, 5, 3.94],
    ]) {
      for (let i = 0; i < n; i++) {
        const u = z + i * step;
        bay(x, 2.05, u, 1.32, 3.04, s);
        bay(x, 7.12, u, 1.52, 4.33, s);
        bay(x, 13.07, u, 0.88, 1.18, s);
        if (n === 5) bay(x, 16.3, u, 1.23, 2.7, s);
        box(x + s * 0.13, 9.33, u - step / 2, 0.36, 6.4, 0.38, trim);
      }
    }
  }
  // Standing seams and raised lantern on the stage roof.
  box(-0.5, 25.44, 49, 24.9, 9.95, 18.2, 0xc9a675);
  box(-0.5, 30.32, 49, 25.6, 0.48, 18.85, slate);
  box(-0.5, 30.94, 49, 16.4, 1.08, 8.1, bronze);
  box(-0.5, 31.54, 49, 17, 0.22, 8.56, slate);
  for (let i = -12; i <= 12; i++)
    box(i - 0.5, 30.58, 49, 0.067, 0.11, 18.52, 0x989d91);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      box(-0.5 + s * 12.49, 25.35, 40.5 + i * 2.1, 0.19, 9.3, 0.22, 0xae8c63);
    box(s * 7.7, 17.39, 22.5, 15.99, 0.29, 31.4, slate, -s * 0.273);
    for (let i = 0; i < 26; i++)
      box(s * 7.7, 17.55, 7.6 + i * 1.2, 16, 0.09, 0.07, 0x929a8f, -s * 0.273);
  }
  box(0, 19.5, 22.6, 0.54, 0.48, 31.3, bronze);
  box(0, 21.5, 25.4, 4.12, 5.5, 3.8, stone);
  box(0, 24.35, 25.4, 4.6, 0.52, 4.24, slate);
  // Recessed doors, paired piers, balcony and upper colonnade.
  box(0, 8.55, 2.24, 20.9, 22.1, 9.7, stone);
  box(0, 3, -2.61, 17, 5.8, 0.12, base);
  for (let i = 0; i < 9; i++)
    box(0, 0.07 + i * 0.157, -6.8 + i * 0.35, 14.4, 0.17, 0.46, 0xd4bea0);
  for (const x of [-4, 0, 4]) {
    bay(x, 1.42, -2.76, 2.1, 4.18);
    bay(x, 7.45, -2.66, 2.22, 4.46);
    oval(x, 14.12, -2.72, 1.95, 2.46, 0.5, trim);
    oval(x, 14.12, -2.98, 1.46, 1.96, 0.14, 0x486488);
    oval(x, 14.32, -3.08, 0.56, 0.78, 0.19, gold);
    oval(x, 13.74, -3.08, 1.08, 0.46, 0.18, gold);
  }
  for (const x of [-6, -2, 2, 6])
    for (const f of [-0.39, 0.39])
      box(x + f, 3.6, -4.85, 0.64, 5.95, 0.86, base);
  box(0, 6.58, -4, 17.65, 0.78, 3.53, trim);
  for (let i = -25; i <= 25; i++)
    box(i * 0.319, 7.43, -5.51, 0.115, 0.96, 0.15, bronze);
  box(0, 7.92, -5.51, 16.65, 0.11, 0.21, bronze);
  for (const x of [-8.28, -6, -2, 2, 6, 8.28]) {
    place(shaft, x, 12.46, -4.9, 0.86, 9.53, 0.86, trim);
    for (const [y, w, c] of [
      [7.31, 1.09, stone],
      [7.63, 1, trim],
      [16.92, 1, base],
      [17.22, 1.2, trim],
    ])
      box(x, y, -4.9, w, 0.34, w, c);
  }
  for (const s of [-1, 1])
    box(s * 5.25, 20.56, 2.1, 10.94, 0.27, 10.2, slate, -s * 0.2);
  box(0, 17.86, -3.84, 18.4, 1.12, 3.62, stone);
  box(0, 18.5, -3.86, 19, 0.23, 3.98, trim);
  const triangle = new T.Shape();
  triangle.moveTo(-9, 18.57);
  triangle.lineTo(9, 18.57);
  triangle.lineTo(0, 21.76);
  triangle.closePath();
  place(
    new T.ExtrudeGeometry(triangle, { depth: 3.5, bevelEnabled: false }),
    0,
    0,
    -5.53,
    1,
    1,
    1,
    stone,
  );
  for (const s of [-1, 1]) {
    box(s * 4.55, 20.19, -3.98, 9.95, 0.33, 3.92, trim, -s * 0.34);
    box(s * 4.55, 20.45, -3.98, 10, 0.14, 4, slate, -s * 0.34);
  }
  // Inscription on the entablature, facing northwest.
  const label = document.createElement("canvas");
  label.width = 1024;
  label.height = 96;
  const ctx = label.getContext("2d");
  ctx.fillStyle = "#fff0b0";
  ctx.font = "bold 72px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("S T Á T N Í   O P E R A", 512, 74);
  const tex = new T.CanvasTexture(label);
  tex.colorSpace = T.SRGBColorSpace;
  const title = new T.Mesh(
    new T.PlaneGeometry(8, 0.73),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  title.rotation.y = Math.PI;
  title.position.set(0, 17.92, -5.7);
  group.add(title);
  for (let i = -16; i <= 16; i++)
    box(i * 0.55, 18.29, -5.71, 0.26, 0.16, 0.28, trim);
  for (let i = -8; i <= 8; i++)
    box(i * 1.35 - 0.5, 25.39, 39.86, 0.13, 9.3, 0.28, 0xae8c63);
  box(-0.5, 29.89, 49, 25.4, 0.29, 18.67, trim);
  // Sculpted groups are simplified to silhouettes at railway scale.
  for (let i = -6; i <= 6; i++) {
    const h = 1.9 - Math.abs(i) * 0.245;
    oval(i * 1.06, 18.8 + h * 0.37, -5.66, 0.97, h * 0.8, 0.56, trim, i * 0.12);
    oval(i * 1.06, 18.8 + h * 0.85, -5.67, 0.43, 0.48, 0.42, trim);
  }
  for (const x of [-9, 0, 9]) {
    const y = x ? 19.65 : 21.95;
    box(x, y, -4.8, 1.39, 0.5, 1.3, base);
    oval(x, y + 1, -4.8, 0.78, 1.82, 0.77, bronze);
    oval(x, y + 2, -4.8, 0.46, 0.56, 0.48, bronze);
    for (const f of [-1, 1])
      oval(x + 0.61 * f, y + 1.35, -4.7, 0.48, 1.87, 0.55, bronze, -f * 0.82);
  }
  for (const [geo, items] of batches) {
    const m = new T.InstancedMesh(
      geo,
      new T.MeshLambertMaterial(),
      items.length,
    );
    items.forEach(([matrix, c], i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, c);
    });
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
}
