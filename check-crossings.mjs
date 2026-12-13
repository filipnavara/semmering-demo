import { zvahovBridge } from "./zvahov.js";
import { approachStreet } from "./portals.js";
import { streetIndex } from "./landing-fit.mjs";
import { gradeWilsonova, stationPoint } from "./wilsonova.js";
import { roadLevel } from "./terrain.js";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as T from "three";
import { upperViaduct, roadBridges, nusleBridge } from "./crossings.js";
import { zlichov } from "./zlichov.js";
import { facadeCoordinates } from "./scenery.js";
const w = JSON.parse(gunzipSync(readFileSync("public/world.bin")));
const V = T.Vector3,
  up = new V(0, 1, 0),
  route = w.route.map((v) => new V(...v));
const at = (s) => {
  const t = (s + w.prefix) / 2,
    i = Math.floor(t);
  return route[i].clone().lerp(route[i + 1], t - i);
};
const pos = (s, x, y = 0) =>
  at(s)
    .addScaledVector(
      at(s + 3)
        .sub(at(s - 3))
        .cross(up)
        .normalize(),
      x,
    )
    .addScaledVector(up, y);
const structures = [];
function mesh(g, m) {
  const obj = new T.Mesh(g, m);
  structures.push(obj);
  return obj;
}
function beam(a, b, width, height) {
  const obj = mesh(
    new T.BoxGeometry(width, height, a.distanceTo(b) + 0.018),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
  );
  obj.position.copy(a).lerp(b, 0.5);
  obj.lookAt(b);
  obj.updateMatrixWorld();
}
import { tramBridges } from "./tram.js";
// Include structural members, skipping small fittings above the deck.
tramBridges(
  (a, b, width, height) => {
    if (width > 1) beam(a, b, width, height);
  },
  mesh,
  () => 180,
);
const tramStructures = structures.length;
upperViaduct(pos, mesh);
const roadStart = structures.length;
const terrainHeights = new Uint16Array(
  gunzipSync(readFileSync("public/land.bin")).buffer,
);
gradeWilsonova(terrainHeights, w.w, w.base, 250 / 62);
const pavement = roadLevel(terrainHeights, w.w, w.base, 250 / 62);
roadBridges(beam, mesh, [], pavement);
const flyover = structures
  .slice(roadStart)
  .filter(
    (obj) =>
      new T.Box3()
        .setFromObject(obj)
        .distanceToPoint(new V(-2060, 199, -2895)) < 65,
  );
zlichov(beam, mesh);
const railLines = w.rails.map((l) => l.map((p) => new V(...p)));
const ray = new T.Raycaster();
// Separate deck heights from street paint on the terrain below.
const surfaces = structures
  .slice(roadStart)
  .filter((o) => o.geometry.attributes.color);
// Probe the overlapping metre of asphalt at each end against the baked
// street itself, so a valid deck suspended above a missing tile fails.
const streetData = gunzipSync(readFileSync("public/streets.bin"));
const lookup = streetIndex(streetData);
const streetAt = (x, n) => lookup(x, n, pavement({ x, z: -n }));
import { vysehradCrossings } from "./vysehrad.js";
import sites from "./vysehrad-sites.json" with { type: "json" };
function checkVysehrad() {
  const first = structures.length;
  vysehradCrossings(beam);
  const parts = structures.splice(first);
  for (const [name, [x, n, a, b, h]] of Object.entries(sites)) {
    const p = (s, t, y) => new V(x + a * s - b * t, y, -n - b * s - a * t);
    const [floor, paths] = {
      stairs: [192.56, [-1.4, 0, 1.4]],
      stream: [190.54, [-2, 0]],
      cycle: [192.68, [-3.3, 0, 1.8]],
    }[name];
    for (const t of paths)
      for (let s = -7.75; s <= (name === "stream" ? 34 : 7.75); s += 0.5) {
        const label = name + " s=" + s + " t=" + t;
        assert(pavement(p(s, t, 0)) < floor, label + " terrain");
        ray.set(p(s, t, floor + 0.35), new V(0, -1, 0));
        const surface = ray.intersectObjects(parts, false)[0]?.point.y;
        assert(Math.abs(surface - floor) < 0.06, label + " floor " + surface);
        if (s > 8 && s < 13) continue;
        ray.set(p(s, t, floor + 0.1), up);
        const roof = ray.intersectObjects(parts, false)[0]?.point.y;
        assert(roof > floor + 2.35 && roof < h, label + " headroom " + roof);
        if (s > 13)
          assert(Math.abs(roof - 194.02) < 0.05, label + " street slab");
      }
    if (name !== "stream") continue;
    for (let t = -14; t <= 14; t += 0.5)
      for (const d of [0, 3.3, 5]) {
        const v = p(19.45 - 0.122 * t + d, t, 0);
        const y = streetAt(v.x, -v.z);
        assert(
          Math.abs(y - (194.75 - 0.006 * t)) < 0.07,
          "Botič grade " + [t, d, y],
        );
      }
    // Follow the four rail grooves across the map tile seam.
    const groove = streetIndex(streetData, 6);
    for (let t = 19; t <= 25; t += 0.1)
      for (const s of [17.6 - 0.046 * (t - 23.43), 20.82 - 0.047 * (t - 20.74)])
        for (const d of [-0.755, 0.755]) {
          const v = p(s + d, t, 0);
          const y = groove(v.x, -v.z, 194.6);
          assert(Math.abs(y - 194.6) < 0.2, "Botič tram " + [t, s, d, y]);
        }
  }
}
checkVysehrad();
for (const [x, n] of [
  ...[-9, -5, -2, 2, 5, 9].map((d) => {
    const p = stationPoint(2649, 1.15 + d, 210);
    return [p.x, -p.z];
  }),
  [-2007.1, 3609.8],
  [-2013.9, 3609.2],
  [-2022.9, 2947],
  [-2060.4, 2939.4],
  [-1998.8, 3013.9],
  [-2031.3, 3019.9],
  [-3636.7, -1042.45],
  [-3986, -1044],
  [-4118, -2541.6],
  [-4104, -2541.6],
]) {
  const street = streetAt(x, n);
  ray.set(new V(x, 225, -n), new V(0, -1, 0));
  const hits = ray.intersectObjects(surfaces, false);
  const gap = Math.min(...hits.map((h) => Math.abs(h.point.y - street)));

  assert(gap < 0.15, "road join " + x + "," + n + " misses pavement");
}
// A connected upper road can still bury a lower one. Walk the lower
// centreline and both wheel paths, counting separate roofs in order.
function checkUnderpass(path, bores, minHeight) {
  const points = path.map(([x, n, h]) => new V(x, h, -n));
  let count = 0,
    under = false,
    minimum = Infinity;
  const down = new V(0, -1, 0);
  const parts = structures.slice(roadStart);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      side = b.clone().sub(a).cross(up).normalize();
    const steps = Math.ceil(a.distanceTo(b) * 2);
    for (let j = 0; j < steps; j++)
      for (const d of [0, -1.45, 1.45]) {
        const p = a
          .clone()
          .lerp(b, (j + 0.5) / steps)
          .addScaledVector(side, d);
        ray.set(p.clone().addScaledVector(up, 0.4), down);
        const floor = ray.intersectObjects(surfaces, false)[0];
        assert(
          floor && Math.abs(floor.point.y - p.y) < 0.2,
          "Missing underpass floor at " + p.toArray(),
        );
        assert(
          pavement(p) < floor.point.y,
          "Terrain intrudes into underpass at " + p.toArray(),
        );
        const street = streetAt(p.x, -p.z);
        assert(
          street === undefined || street < floor.point.y + 0.05,
          "Duplicate street in underpass",
        );
        ray.set(floor.point.clone().addScaledVector(up, 0.1), up);
        const roof = ray.intersectObjects(parts, false)[0];
        if (roof) minimum = Math.min(minimum, roof.distance + 0.1);
        if (d === 0) {
          if (roof && !under) count++;
          under = Boolean(roof);
        }
      }
  }
  assert.equal(count, bores, "Wrong number of underpass roofs");
  assert(minimum >= minHeight, "Insufficient underpass clearance");
  console.log(
    "Wilsonova service road",
    count,
    "spans, minimum headroom",
    minimum.toFixed(2),
    "m",
  );
}
checkUnderpass(
  JSON.parse(readFileSync("wilsonova-access.json")).service,
  2,
  2.5,
);

// A rail deck can be present in plan while the bank still blocks the street.
function checkZvahov() {
  const first = structures.length;
  zvahovBridge(pos, beam);
  const bridge = structures.splice(first);
  let min = Infinity;
  for (const offset of [-2, 0, 2]) {
    let covered = 0,
      previous;
    for (let d = -23; d <= 17; d += 0.5) {
      const p = new V(
        -4615.19 + 0.91 * d - 0.415 * offset,
        0,
        1627.82 + 0.415 * d + 0.91 * offset,
      );
      const h = streetAt(p.x, -p.z);
      assert(
        Number.isFinite(h) && Math.abs(pavement(p) - h) < 0.04,
        "Žvahov road surface at " + d,
      );
      if (previous !== undefined)
        assert(Math.abs(previous - h) < 0.085, "Žvahov road grade at " + d);
      previous = h;
      ray.set(p.setY(h + 0.05), up);
      const hit = ray.intersectObjects(bridge, false)[0];
      if (hit) {
        min = Math.min(min, hit.distance + 0.05);
        covered += 0.5;
      }
    }
    assert(covered > 11 && covered < 17, "Žvahov span over both tracks");
  }
  assert(min >= 3.5, "Žvahov road obstructed");
  console.log(
    "Žvahov railway bridge, minimum model headroom",
    min.toFixed(2),
    "m",
  );
}
checkZvahov();

// Exercise both sides of each transverse joint and the lanes between
// them. Ground-level street samples alone miss holes in a raised ramp.
const asphalt = (q) => {
  ray.set(q, new V(0, -1, 0));
  return ray
    .intersectObjects(surfaces, false)
    .find(
      (o) =>
        new T.Color()
          .fromBufferAttribute(o.object.geometry.attributes.color, o.face.a)
          .getHex() === 0x5b5e61,
    )?.point.y;
};
// The retaining wall at the north portal carries Legerova independently
// of the ordinary bridge approaches. Check its actual road triangles.
function checkLegerova() {
  const P = (d, x = 0) => pos(d - w.prefix, x);
  const ramp = [];
  approachStreet(
    P,
    w.street,
    null,
    (g, m) => {
      if (m.color.getHex() === 0x5b5e61) ramp.push(new T.Mesh(g, m));
    },
    () => {},
  );
  const height = (q) => {
    ray.set(q.clone().setY(230), new V(0, -1, 0));
    return ray.intersectObjects(ramp, false)[0]?.point.y;
  };
  const origin = P(480),
    right = P(480, 1).sub(origin),
    along = new V(-right.z, 0, right.x);
  for (const x of [12.5, 14, 17, 20, 21.5]) {
    const p = origin
      .clone()
      .addScaledVector(right, x)
      .addScaledVector(along, -4);
    const q = p.clone().addScaledVector(along, -0.05);
    assert(
      Math.abs(height(p.addScaledVector(along, 0.05)) - streetAt(q.x, -q.z)) <
        0.12,
      "Legerova at Vinohradská " + x,
    );
  }
  const access = JSON.parse(readFileSync("wilsonova-access.json"));
  for (const [path, width] of [
    [access.east, 9.45],
    [access.turn, 3.8],
  ]) {
    const [[x, n], [X, N]] = path;
    const dir = new V(X - x, 0, n - N).normalize();
    const side = dir.clone().cross(up);
    for (let f = -0.45; f <= 0.46; f += 0.05) {
      const q = new V(x, 218, -n).addScaledVector(side, width * f);
      assert(
        Math.abs(
          height(q.clone().addScaledVector(dir, -0.05)) -
            asphalt(q.addScaledVector(dir, 0.05)),
        ) < 0.02,
        "Legerova deck splice " + x + " " + f,
      );
    }
  }
  assert.equal(ramp.length, 1);
  const a = ramp[0].geometry.attributes.position;
  for (let i = 0; i < a.count; i += 6) {
    const point = (k) => new V().fromBufferAttribute(a, i + k);
    for (const t of [0.1, 0.5, 0.9]) {
      const p = point(0).lerp(point(1), t),
        q = point(5).lerp(point(2), t);
      assert(q.distanceTo(p) > 3.4, "Legerova pinched lane");
      for (let j = 1; j < 10; j++) {
        const v = p.clone().lerp(q, j / 10);
        const y = height(v);
        assert(
          y && y >= pavement(v) - 0.01 && y > (streetAt(v.x, -v.z) ?? 0) - 0.01,
          "Legerova obstruction " +
            [v.x, v.z, y, pavement(v), streetAt(v.x, -v.z)],
        );
      }
    }
  }
  console.log("Legerova junction, lane surfaces and both branches passed");
}
checkLegerova();

for (const [s, d, width] of [
  [2769, -15.7, 3.8],
  [2793.4, 0, 6.7],
  [2847, 18.425, 4.6],
]) {
  for (const f of [-1, -0.5, 0, 0.5, 1]) {
    const sides = [-0.05, 0.05].map((ds) =>
      asphalt(stationPoint(s + ds, d + width * f, 217)),
    );
    assert(Math.abs(sides[0] - sides[1]) < 0.02, "Wilsonova splice at " + s);
  }
}
for (let s = 2652; s < 2885; s += 2) {
  for (let d = -23; d <= 24; d++) {
    const q = stationPoint(s, d, 217),
      road = asphalt(q);
    if (Math.abs(d) < 6) assert(road, "Missing Wilsonova carriageway at " + s);
    if (road !== undefined)
      assert(
        road >= pavement(q) - 0.01,
        "Terrain over Wilsonova at " + s + "," + d,
      );
  }
}
for (let d = 54; d < 167; d += 3) {
  const q = stationPoint(2853, d, 210);
  assert.equal(
    streetAt(q.x, -q.z),
    undefined,
    "Station passage rendered on tracks",
  );
}
for (const x of [-2013, -2007, -2004, -1994, -1984, -1981, -1976]) {
  for (const n of [3182.9, 3183.1]) {
    ray.set(new V(x, 205, -n), new V(0, -1, 0));
    assert(
      ray
        .intersectObjects(surfaces, false)
        .some((h) => Math.abs(h.point.y - 203) < 0.02),
      "Wilsonova merge gap at " + x,
    );
  }
}
for (const [name, x, n, h] of [
  ["Podvinný mlýn", 1491, 5557, 192.2],
  ["Nad Kolčavkou", 1198, 5462, 189.9],
  ["Libeň", 840, 5673, 201.1],
  ["Čuprova", 1127, 5068, 205.6],
  ["Pod Krejcárkem", 228, 3598, 248],
  ["Wilsonova east ramp", -1987, 3082, 204],
  ["Wilsonova west ramp", -2016, 3084, 203.2],
  ["Opera link", -2290, 2422, 209.9],
  ["Bělehradská", -1880, 684, 197.1],
  ["Závišova", -2119, 593, 196.2],
  ["Na Folimance", -2283, 668, 195.7],
  ["Kongresová", -2442, 287, 240.6],
  ["Císařská louka", -3874, -887, 194.6],
  ["Dvorecký most", -3814, -1043, 196.56],
  ["Strakonická", -4158, -1923, 195.7],
  ["Barrandov upper ramp", -4314, -2139, 208.65],
  ["Barrandov lower ramp", -4324, -2122, 204],
  ["Barrandov river deck", -4167, -2338, 203],
  ["Hlubočepská", -4770, -2425, 201.7],
  ["Dalejský potok", -5394, -2017, 214.2],
  ["Pod Útesy", -5188, -1968, 211.3],
  ["Ke Hřbitovu", -5079, -1927, 209.1],
]) {
  ray.set(new V(x, h + 1, -n), new V(0, -1, 0));
  assert(
    ray
      .intersectObjects(surfaces, false)
      .some((hit) => Math.abs(hit.point.y - h) < 0.4),
    name + " missing deck",
  );
}
function check(name, center, radius, tracks) {
  const candidates = structures.filter(
    (obj) =>
      new T.Box3().setFromObject(obj).distanceToPoint(center) < radius + 50,
  );
  const bounds = candidates.map((obj) => new T.Box3().setFromObject(obj));
  let min = Infinity,
    covered = 0;
  const lanes = new Set();
  for (const line of tracks) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      if (a.distanceTo(center) > radius) continue;
      // Only test objects whose plan bounds reach this track segment.
      const nearby = candidates.filter((_, j) => {
        const { min, max } = bounds[j];
        return (
          min.x <= Math.max(a.x, b.x) + 3 &&
          max.x >= Math.min(a.x, b.x) - 3 &&
          min.z <= Math.max(a.z, b.z) + 3 &&
          max.z >= Math.min(a.z, b.z) - 3
        );
      });
      if (!nearby.length) continue;
      const side = b.clone().sub(a).cross(up).normalize();
      const steps = Math.ceil(a.distanceTo(b) / 0.25);
      for (let k = 0; k < steps; k++) {
        const origin = a
          .clone()
          .lerp(b, k / steps)
          .addScaledVector(up, 0.452);
        for (const x of [-2.5, -1.5, 0, 1.5, 2.5]) {
          ray.set(origin.clone().addScaledVector(side, x), up);
          const hit = ray.intersectObjects(nearby, false)[0];
          if (hit) {
            min = Math.min(min, hit.distance);
            covered++;
            lanes.add(x);
          }
        }
        for (const sign of [-1, 1]) {
          ray.set(
            origin.clone().addScaledVector(up, 1),
            side.clone().multiplyScalar(sign),
          );
          const hit = ray.intersectObjects(nearby, false)[0];
          assert(!hit || hit.distance > 2.5, name + " pier obstructs track");
        }
      }
    }
  }
  console.log(
    name,
    covered,
    "overhead samples, minimum headroom",
    min.toFixed(2),
    "m",
  );
  assert(lanes.size === 5 && min > 5.5);
}
check("Pod Plynojemem", new V(705, 217, -4102), 220, railLines);
check("Wilsonova", new V(-2005, 195, -3095), 230, railLines);
ray.set(new V(...w.north[1400]), up);
assert(
  ray.intersectObjects(structures.slice(0, tramStructures), false).length,
  "Missing Libeň tram bridge",
);
check("Smíchov footbridge", new V(-4142, 198, -405), 80, railLines);
check("Barrandov ramps", new V(-4348, 195, 2174), 135, railLines);
check("Upper viaduct", new V(-5369, 219, 2045), 13, railLines);
check("Radlická", at(7854), 19, [route]);
check("Footbridge", at(7885), 10, [route]);
for (const [name, distance, radius] of [
  ["Nuselský most", 2408, 28],
  ["Dobříšská", 5442, 150],
  ["Křížová", 5966, 15],
  ["Nový Zlíchov", 6054, 12],
  ["Kosořská", 7696, 14],
  ["Žvahov footbridge", 8706, 14],
  ["U Dívčích hradů", 10630, 12],
])
  check(name, at(distance - w.prefix), radius, railLines);
check("Na Zlíchově", new V(-4042, 195, 1104), 28, railLines);

// No windows above the eaves on either a connected or separate gable.
const wall = [
  0, 0, 0, 6, 0, 0, 6, 6, 0, 0, 0, 0, 6, 6, 0, 0, 6, 0, 0, 6, 0, 6, 6, 0, 3, 9,
  0,
];
const uv = facadeCoordinates(wall, () => 0);
assert(uv[2] > 0 && uv[7] === 0 && (uv[26] === 0 || uv[25] < 0));
assert(
  facadeCoordinates([0, 2, 0, 6, 2, 0, 3, 5, 0], () => 0).every((v) => v === 0),
);

// The south portal roofs taper below the adjacent main line.
for (const line of railLines)
  for (const p of line) {
    if (Math.hypot(p.x + 4030, p.z - 1214) > 30) continue;
    for (const direction of [up, new V(0, -1, 0)]) {
      ray.set(p.clone().addScaledVector(up, 0.452), direction);
      const hit = ray.intersectObjects(structures, false)[0];
      assert(
        !hit || hit.distance > (direction === up ? 5.5 : 0.25),
        "Zlíchov portal obstructs railway",
      );
    }
  }

// Neither pedestrian subway may put a parapet through an adjacent track.
import { hillside } from "./hillside.js";
const first = structures.length;
hillside({ ...w.walks, paths: [] }, beam, [], () => false);
const passages = structures.slice(first);
for (const line of railLines) {
  for (const p of line) {
    if (Math.hypot(p.x - 232, p.z + 3728) > 53) continue;
    ray.set(p.clone().addScaledVector(up, 2), new V(0, -1, 0));
    const hit = ray.intersectObjects(passages, false)[0];
    assert(
      !hit || hit.distance > 1.82,
      "Vítkov passage obstructs rail at " + p.toArray(),
    );
  }
}
for (const i of [5, 11]) {
  const [a, b] = w.walks.crossing
    .slice(i - 1, i + 1)
    .map(([x, y, z]) => new V(x, z + 0.5, -y));
  for (let j = 0; j <= 10; j++) {
    ray.set(a.clone().lerp(b, j / 10), up);
    const roof = ray.intersectObjects(passages, false)[0];
    assert(roof && roof.distance > 2.4, "Vítkov footway headroom");
  }
}

// Both tram tracks must cross at street level with the railway overhead.
const beforeNusle = structures.length;
nusleBridge(beam, railLines, []);
const decks = structures.slice(beforeNusle);
const ground = gunzipSync(readFileSync("public/land.bin"));
for (const [x, z, X, Z] of [
  [-2284.13, -642, -2250, -625.9],
  [-2282.99, -645.36, -2250.52, -630.25],
]) {
  let covered = 0;
  for (let i = 0; i <= 60; i++) {
    const q = new V(x, 0, z).lerp(new V(X, 0, Z), i / 60);
    const col = Math.round(((q.x - w.base[0]) * 62) / 250),
      row = Math.round(((-q.z - w.base[1]) * 62) / 250);
    q.y = ground.readUInt16LE(2 * (col + row * w.w)) / 100 + 0.1;
    assert(q.y < 195.6, "Tram line climbs onto the Nusle embankment");
    ray.set(q, up);
    const roof = ray.intersectObjects(decks, false)[0];
    if (roof) {
      covered++;
      assert(roof.distance > 5, "Nusle tram headroom");
    }
  }
  assert(covered > 28, "Missing Nusle span");
}
for (const id of [361, 362, 363]) {
  let count = 0;
  for (const q of railLines[id]) {
    if (Math.hypot(q.x + 2269, q.z + 641) > 15) continue;
    ray.set(q.clone().addScaledVector(up, 1), new V(0, -1, 0));
    const deck = ray.intersectObjects(decks, false)[0];
    assert(
      deck && deck.distance > 0.82 && deck.distance < 1.15,
      "Nusle deck at " + q.toArray(),
    );
    count++;
  }
  assert(count > 8);
}
console.log("Nusle tramway and three railway decks passed");

// Follow both tram curves across Wilsonova and its two flanking ramps.
for (const controls of [
  [
    [-2091.43, 2891.67],
    [-2069, 2886.7],
    [-2048, 2890.6],
    [-2029.06, 2908.03],
  ],
  [
    [-2088.35, 2894.53],
    [-2067, 2891.17],
    [-2050, 2892.7],
    [-2029.07, 2912.19],
  ],
]) {
  const curve = new T.CubicBezierCurve3(
    ...controls.map(([x, y]) => new V(x, 0, -y)),
  );
  let min = Infinity,
    covered = 0;
  for (const p of curve.getSpacedPoints(140)) {
    const col = Math.round(((p.x - w.base[0]) * 62) / 250),
      row = Math.round(((-p.z - w.base[1]) * 62) / 250);
    p.y = ground.readUInt16LE(2 * (col + row * w.w)) / 100 + 0.1;
    assert(p.y < 200, "Tram rises onto Wilsonova");
    ray.set(p, up);
    const roof = ray.intersectObjects(flyover, false)[0];
    if (roof) {
      covered++;
      min = Math.min(min, roof.distance);
    }
  }
  console.log("Wilsonova tram clearance", min.toFixed(2), covered);
  assert(min > 5 && covered > 65);
}
