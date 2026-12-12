import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Vector3 as V } from "three";
import { riverSections } from "./river.js";

const world = JSON.parse(gunzipSync(readFileSync("public/world.bin")));
const rails = world.rails.map((line) => line.map((p) => new V(...p)));
const route = world.route.map((p) => new V(...p));
const at = (d) =>
  route[Math.floor(d / 2)]
    .clone()
    .lerp(route[Math.floor(d / 2) + 1], (d / 2) % 1);
const P = (d, x = 0) =>
  at(d).addScaledVector(
    at(d + 3)
      .sub(at(d - 3))
      .cross(new V(0, 1, 0))
      .normalize(),
    x,
  );
const sections = riverSections(P, rails);
// Check the actual rail samples between sections, including both switches.
// Compute distances perpendicular to the straight edges of each deck panel.
let min = Infinity,
  checked = 0;
for (let i = 1; i < sections.length; i++) {
  const a = sections[i - 1],
    b = sections[i];
  const A = P(a.d),
    B = P(b.d);
  const start = P(a.d, 1).sub(A),
    end = P(b.d, 1).sub(B);
  const edges = ["left", "right"].map((key) => [
    P(a.d, a[key]),
    P(b.d, b[key]),
  ]);
  let count = 0;
  for (const line of rails)
    for (const p of line) {
      if (
        Math.abs(p.x - A.x) > 13 ||
        Math.abs(p.z - A.z) > 13 ||
        Math.abs(p.y - A.y) > 1
      )
        continue;
      const cross = (u, v) => u.x * v.z - u.z * v.x;
      if (
        cross(start, p.clone().sub(A)) > 0 ||
        cross(end, p.clone().sub(B)) < 0
      )
        continue;
      for (const [j, [u, v]] of edges.entries()) {
        const diff = v.clone().sub(u);
        const gap =
          (cross(diff, p.clone().sub(u)) * (j === 0 ? 1 : -1)) /
          Math.hypot(diff.x, diff.z);
        min = Math.min(min, gap);
      }
      count++;
    }
  assert(count >= 4, "Missing paired tracks near " + a.d + " m");
  checked += count;
}
console.log(
  checked,
  "track samples, minimum centreline to deck edge",
  min.toFixed(2),
  "m",
);
assert(min > 2.95, "Track too close to the railing");
