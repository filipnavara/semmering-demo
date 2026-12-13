import * as T from "three";

// Both mapped railway spans at the west throat of Praha-Žvahov.
// Distances follow the riding track from Smíchov. The neighbouring
// track runs 5.32 metres to its left across the skew opening.
export const start = 4432,
  end = 4464;

export function zvahovBridge(pos, beam, mesh) {
  const centre = -2.66,
    half = 5.86;
  const stone = 0xa39a8b,
    coping = 0xc3bbaa,
    steel = 0x455b59;
  for (let s = start; s < end; s += 4) {
    const run = (x, h, w, depth, color) =>
      beam(pos(s, x, h), pos(s + 4, x, h), w, depth, color);
    run(centre, -0.52, 2 * half, 0.96, stone);
    for (const f of [-1, 1]) {
      const x = centre + f * half;
      run(x, -0.12, 0.42, 0.55, coping);
      run(x, -0.65, 0.18, 0.63, steel);
      for (const h of [-0.94, -0.35]) run(x, h, 0.34, 0.085, steel);
      for (const h of [0.64, 1.15]) run(x, h, 0.074, 0.074, steel);
      for (const d of [s, s + 2]) {
        beam(pos(d, x, 0.12), pos(d, x, 1.18), 0.092, 0.092, steel);
        beam(
          pos(d, x + f * 0.115, -0.91),
          pos(d, x + f * 0.115, -0.38),
          0.09,
          0.1,
          steel,
        );
      }
    }
  }
  for (const f of [-1, 1]) {
    // Follow the road skew rather than squaring the abutments to the tracks.
    const bearing = (x) => 4451.1 + 0.56 * x + f * 7.65;
    const a = centre - half,
      b = centre + half;
    beam(pos(bearing(a), a, -5.1), pos(bearing(b), b, -5.1), 2.1, 8.35, stone);
    beam(
      pos(bearing(a), a, -1.28),
      pos(bearing(b), b, -1.28),
      2.5,
      0.62,
      coping,
    );
    for (const x of [a, b]) {
      const s = bearing(x),
        t = f < 0 ? start : end;
      beam(pos(s, x, -4.95), pos(t, x, -4.95), 0.65, 8, stone);
      beam(pos(t, x, 0.12), pos(t, x, 1.18), 0.092, 0.092, steel);
    }
  }
  if (mesh) clearanceSigns(pos, mesh);
}

// Verge plants were sampled before the road cutting was opened.
export function inCut(x, z) {
  const dx = x + 4615.19,
    dz = z - 1627.82;
  return (
    Math.abs(dx * 0.415 - dz * 0.91) < 9 &&
    Math.abs(dx * 0.91 + dz * 0.415 + 4) < 22
  );
}

function clearanceSigns(pos, mesh) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  for (const [radius, colour] of [
    [64, "#c42c23"],
    [52, "#fff9e8"],
  ]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(64, 64, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#212223";
  ctx.textAlign = "center";
  ctx.font = "bold 35px sans-serif";
  ctx.fillText("3,5 m", 64, 76);
  for (const f of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(53, 64 + f * 49);
    ctx.lineTo(75, 64 + f * 49);
    ctx.lineTo(64, 64 + f * 26);
    ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshLambertMaterial({ map, alphaTest: 0.5 });
  for (const [x, f] of [
    [-8.52, -1],
    [3.2, 1],
  ]) {
    const s = 4451.1 + 0.56 * x;
    const sign = mesh(new T.CircleGeometry(0.49, 32), material);
    sign.position.copy(pos(s, x + f * 0.23, -0.39));
    sign.lookAt(pos(s, x + f * 10, -0.39));
  }
}
