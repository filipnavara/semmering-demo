import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { movements, pathFor, timetable } from "./traffic.js";
const world = JSON.parse(gunzipSync(readFileSync("public/world.bin")));
const vectors = (rows) => rows.map((p) => new Vector3(...p));
const ride = vectors(world.north.concat(world.route));
const rails = world.rails.map(vectors);
const stops = [0, 6124, 10778, 15348, 18694],
  clock = timetable(stops);
for (const stop of stops.slice(1, -1)) {
  assert(Math.abs(clock(stop) - clock(stop - 0.01) - 7.5) < 0.01);
}
for (const [kind, ids, d, nose, speed, start, end] of movements) {
  const route = pathFor(rails, ids);
  for (let i = 1; i < ids.length; i++) {
    const a = ids[i - 1],
      b = ids[i];
    assert(
      rails[Math.abs(a)]
        .at(a > 0 ? -1 : 0)
        .distanceTo(rails[Math.abs(b)].at(b > 0 ? 0 : -1)) < 0.01,
      "Disconnected track at " + d,
    );
  }
  assert(nose > start && nose < route.length - end);
  const position = route.at(nose);
  assert(position.distanceTo(ride[d >> 1]) < 110, "Missed cue at " + d);
  let nearest = Infinity;
  for (let m = start; m <= route.length - end; m += 1) {
    const p = route.at(m);
    for (let i = 1; i < ride.length; i++) {
      const a = ride[i - 1],
        b = ride[i];
      if (Math.abs(p.x - a.x) > 9 || Math.abs(p.z - a.z) > 9) continue;
      const along = b.clone().sub(a);
      const u = Math.max(
        0,
        Math.min(1, p.clone().sub(a).dot(along) / along.lengthSq()),
      );
      nearest = Math.min(nearest, p.distanceTo(along.multiplyScalar(u).add(a)));
    }
  }
  console.log(kind, d, nearest.toFixed(2));
  assert(nearest > 3.1, "Too close to the running line at " + d);
}
