import * as T from "three";
import { plate } from "./railcar.js";
import { night } from "./night.js";

// Keep the survey shell for the long wings. Wrap the taller centre with
// a steel window grid, projecting cornice and platform-side entrance.
export function station(scene, pos, beam, lamps) {
  const origin = pos(0),
    forward = pos(4).sub(pos(-4));
  forward.y = 0;
  forward.normalize();
  const west = forward.clone().cross(new T.Vector3(0, 1, 0));
  const p = (s, x, y) =>
    origin
      .clone()
      .addScaledVector(forward, s)
      .addScaledVector(west, x)
      .addScaledVector(new T.Vector3(0, 1, 0), y);
  const slab = (a, b, x, y, w, h, c) => beam(p(a, x, y), p(b, x, y), w, h, c);
  const post = (s, x, lo, hi, w, c) => beam(p(s, x, lo), p(s, x, hi), w, w, c);
  const stone = 0xd6c6ab,
    metal = 0x465854,
    cream = 0xf5ebd2;
  const glazing = new T.MeshPhongMaterial({
    color: 0x35535b,
    shininess: 65,
    emissive: 0xffc575,
  });
  function sign(text, s, x, y, width, h, across = false) {
    const board = plate(text, width, h, "#123972", "#ffffff");
    board.position.copy(p(s, x, y));
    board.lookAt(across ? p(s, x + 1, y) : p(s - 1, x, y));
    scene.add(board);
  }
  slab(-40, 110, -57, 8.48, 20, 0.36, stone);
  slab(-40, 110, -47.18, 8.1, 0.26, 0.38, metal);
  slab(-35, 108, -45.3, 4.2, 5, 0.3, cream);
  for (let i = -34; i < 108; i += 8) post(i, -43.5, -1, 4.2, 0.28, metal);
  slab(-10, 36, -57, 7.5, 19, 13, stone);
  slab(-11, 37, -57, 14.13, 22, 0.55, cream);
  slab(-10, 36, -57, 14.5, 20, 0.22, metal);
  for (const x of [-47.36, -66.64]) {
    const pane = new T.Mesh(new T.BoxGeometry(42, 8.4, 0.28), glazing);
    pane.position.copy(p(13, x, 8.5));
    pane.lookAt(p(13, x + 1, 8.5));
    scene.add(pane);
    for (let i = -8; i <= 34; i += 2) post(i, x, 4.25, 12.85, 0.48, metal);
    for (let y = 4.4; y <= 12.6; y += 2) slab(-8, 34, x, y, 0.39, 0.12, cream);
  }
  sign("PRAHA–SMÍCHOV", 13, -47.03, 10.4, 22, 2.4, true);
  for (const x of [-7.15, -26.35]) {
    for (let s = -58; s < 98; s += 24) {
      slab(s, s + 3, x, 1.43, 0.68, 0.17, 0x966049);
      slab(s, s + 3, x - 0.32, 1.69, 0.13, 0.5, 0xa37050);
      for (const a of [s + 0.4, s + 2.6]) post(a, x, 0.85, 1.42, 0.15, metal);
    }
    for (const s of [-44, 4, 52]) {
      post(s, x, 0.84, 4.37, 0.13, metal);
      sign(x === -7.15 ? "3" : "2", s - 0.12, x, 3.8, 1, 1);
      sign("Praha-Smíchov", s, x + 0.14, 2.86, 5.6, 0.79, true);
    }
  }
  // Construction strip between the station and western storage sidings.
  const yellow = 0xe6a638;
  slab(-72, 66, 44, 0.39, 18, 1.12, 0xb7aa93);
  for (const x of [35, 53])
    for (let s = -72; s < 66; s += 3)
      slab(s, s + 3, x, 1.47, 0.43, 1.12, s % 2 ? 0xc64a32 : cream);
  for (let level = 0; level < 3; level++) {
    const y = 1 + level * 3.65,
      end = level === 2 ? -42 : -22;
    slab(-68, end, 44, y, 14, 0.32, 0xcac5b9);
    for (let s = -66; s < end; s += 6)
      for (const x of [38, 50]) post(s, x, y, y + 3.65, 0.53, 0xb1aaa0);
  }
  for (const x of [43, 45]) {
    for (const s of [0, 2]) post(s, x, 1, 32, 0.2, yellow);
    for (let y = 1; y < 32; y += 2) {
      beam(p(0, x, y), p(2, x, y + 2), 0.12, 0.12, yellow);
      beam(p(2, x, y), p(0, x, y + 2), 0.12, 0.12, yellow);
    }
    slab(-13, 38, x, 30, 0.21, 0.23, yellow);
    for (let s = -13; s < 38; s += 3)
      for (const i of [0, 3])
        beam(p(s + i, x, 30), p(s + 1.5, 44, 32), 0.15, 0.15, yellow);
  }
  slab(-13, 38, 44, 32, 0.22, 0.24, yellow);
  slab(-13, -8, 44, 29, 3.2, 2.15, 0x8e8d85);
  slab(2, 4, 44, 28.8, 2, 2.24, metal);
  post(1, 44, 31, 37, 0.31, yellow);
  for (const s of [-12, 27])
    beam(p(1, 44, 37), p(s, 44, 32), 0.09, 0.09, metal);
  for (const s of [24, 24.5]) post(s, 44, 11, 30, 0.045, metal);
  slab(23.7, 24.8, 44, 11, 0.72, 1, yellow);
  for (let i = 0; i < 5; i++)
    slab(35, 47, 38 + i * 3, 2.3, 2.6, 2.6, [0x516c78, 0xb15b3c, cream][i % 3]);
  for (let i = -30; i < 100; i += 12)
    lamps.push([p(i, -44, 4), p(i, -44, 0), 6]);
  return () => {
    glazing.emissiveIntensity = 0.65 * night.value;
  };
}
