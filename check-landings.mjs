import { gunzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { roadBridges } from "./crossings.js";
import { gradeWilsonova } from "./wilsonova.js";
import { roadLevel } from "./terrain.js";
import { fit, standard, evaluate, streetIndex } from "./landing-fit.mjs";
const read = (name) => gunzipSync(readFileSync("public/" + name + ".bin"));
const w = JSON.parse(read("world")),
  heights = new Uint16Array(read("land").buffer);
gradeWilsonova(heights, w.w, w.base, 250 / 62);
const ground = roadLevel(heights, w.w, w.base, 250 / 62);
const street = streetIndex(read("streets"));
const ends = [];
roadBridges(
  () => {},
  () => {},
  [],
  ground,
  (e) => {
    ends.push(e);
  },
);
let total = 0,
  before = 0,
  after = 0;
const plans = {},
  review = {};
for (const end of ends) {
  const id = end.id;
  const plan = fit(end, street, ground);
  const { issues } = evaluate(end, plan, street, ground);
  total += end.lanes;
  before += evaluate(end, standard, street, ground).issues.length;
  after += issues.length;
  if (plan !== standard) plans[id] = plan;
  if (issues.length) review[id] = issues;
}
console.log(
  ends.length,
  "approaches,",
  total,
  "lanes,",
  Object.keys(plans).length,
  "adjustments,",
  before,
  "flags before fitting,",
  after,
  "remaining",
);
for (const [id, issues] of Object.entries(review))
  console.log("Review", id, JSON.stringify(issues));

assert(
  ends.length > 0 && after === 0,
  "Unresolved approaches. Check for a fork, turn or different road level.",
);
assert.equal(
  new Set(ends.map((e) => e.id)).size,
  ends.length,
  "Two approach plans share a key",
);
// Probe the actual rendered asphalt just inside the seam. Never accept a
// sidewalk, the underside of a deck or paint as a successful join.
import * as T from "three";
const meshes = [];
roadBridges(
  () => {},
  (g, m) => meshes.push(new T.Mesh(g, m)),
  [],
  ground,
  (e) => plans[e.id],
);
const ray = new T.Raycaster(),
  down = new T.Vector3(0, -1, 0);
const asphalt = (q) => {
  ray.set(q.clone().setY(q.y + 3), down);
  return ray
    .intersectObjects(meshes, false)
    .filter(
      (h) =>
        new T.Color()
          .fromBufferAttribute(h.object.geometry.attributes.color, h.face.a)
          .getHex() === 0x5b5e61,
    )
    .map((h) => h.point.y);
};
for (const end of ends) {
  const { axis, dir, cross, offset, lanes, curb, id } = end;
  const [length, shift, scale, lift, median = 0] = plans[id] ?? standard;
  for (let j = 0; j < lanes; j++) {
    const f = (2 * j + 1) / lanes - 1;
    const a = axis.clone().addScaledVector(cross, offset + curb * f);
    a.y += lift;
    const b = axis
      .clone()
      .addScaledVector(
        cross,
        offset + shift + curb * f * scale + Math.sign(f) * median,
      )
      .addScaledVector(dir, length);
    b.y = ground(b);
    const target = street(b.x, -b.z, b.y);
    const seam = asphalt(a.clone().lerp(b, 1 - 0.05 / length));
    const gap = Math.min(...seam.map((y) => Math.abs(y - target)));
    assert(gap < 0.15, id + " lane " + j + " gap " + gap);
    let prev;
    for (let k = 0; k < length; k++) {
      const p = a.clone().lerp(b, (k + 0.05) / length);
      const nearby = asphalt(p).sort(
        (x, y) => Math.abs(x - p.y) - Math.abs(y - p.y),
      );
      assert(
        nearby.length && Math.abs(nearby[0] - p.y) < 0.45,
        id + " missing lane " + j,
      );
      assert(
        prev === undefined || Math.abs(prev - nearby[0]) <= 0.2,
        id + " abrupt grade in lane " + j,
      );
      assert(ground(p) - nearby[0] <= 0.25, id + " buried lane " + j);
      prev = nearby[0];
    }
  }
}

if (process.argv.includes("--write"))
  writeFileSync("landings.json", JSON.stringify(plans, null, 2) + "\n");
else
  assert.deepEqual(
    plans,
    JSON.parse(readFileSync("landings.json")),
    "Run npm run fit-roads and check the new joins",
  );
