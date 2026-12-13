import * as T from "three";
import { coach, railcar, plate } from "./railcar.js";
import { cityElefant, spacing } from "./cityelefant.js";
import { night } from "./night.js";

// Paths are ordered survey polylines from world. Negative indices run backwards.
// Each cue pairs a distance on our ride with the opposing train's nose along
// its own path. Terminating movements brake to a stand before the last switch.
export const movements = [
  // type, segments, meeting point, nose, m/s, start and end margins
  ["local", [1226], 95, 213, 10, 6, 25],
  [
    "electric",
    [1030, 1031, 1033, 1047, 1050, 1059, 1063, 1028, 1006],
    1400,
    1240,
    18,
    8,
    15,
  ],
  ["express", [1041], 2930, 460, 21, 12, 10],
  ["electric", [391], 4340, 863, 19, 10, 85],
  ["local", [158, 41, 48, 57], 6090, 284, 10, 7, 10],
  ["electric", [-362, -365], 7390, 1220, 18, 10, 10],
  ["express", [-356], 9130, 464, 19, 10, 10],
  [
    "electric",
    [-532, -537, -543, -547, -549, -310, -311, -313, -316, -318],
    9950,
    615,
    16,
    15,
    12,
  ],
  ["local", [-622], 10778, 314, 8, 95, 12],
  ["freight", [978], 13695, 2071, 14, 12, 6],
  ["local", [-959], 15330, 270, 11, 45, 20],
];

export function pathFor(lines, ids) {
  const points = [],
    lengths = [];
  let length = 0;
  for (const id of ids) {
    const segment = lines[Math.abs(id)];
    for (const p of id < 0 ? [...segment].reverse() : segment) {
      if (points.length) {
        const gap = p.distanceTo(points.at(-1));
        if (gap < 0.001) continue;
        length += gap;
      }
      points.push(p);
      lengths.push(length);
    }
  }
  function at(s) {
    let lo = 0,
      hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] < s) lo = mid;
      else hi = mid;
    }
    return points[lo]
      .clone()
      .lerp(points[hi], (s - lengths[lo]) / (lengths[hi] - lengths[lo]));
  }
  return { at, length };
}

// Integrate the same capped acceleration curve used by the ride. This makes
// traffic move independently even as the player decelerates at a platform.
export function timetable(stops) {
  const limit = (16.7 ** 2 - 4) / 1.15;
  function seconds(d) {
    return (
      (2 * (Math.sqrt(4 + 1.15 * Math.min(d, limit)) - 2)) / 1.15 +
      Math.max(0, d - limit) / 16.7
    );
  }
  return (distance) => {
    let time = 0;
    for (let i = 1; i < stops.length; i++) {
      const length = stops[i] - stops[i - 1],
        x = distance - stops[i - 1];
      if (x < length)
        return (
          time +
          (x < length / 2
            ? seconds(x)
            : 2 * seconds(length / 2) - seconds(length - x))
        );
      time += 2 * seconds(length / 2) + 7.5;
    }
    return time;
  };
}

function locomotiveTrain(scene, mesh, freight) {
  const stock = [];
  function vehicle(length, base, paint) {
    const parts = coach(scene, mesh, length / 2 - 2);
    const { box, add, root } = parts;
    box(0, 0.82, 0, 2.72, 0.38, length - 0.5, 0x293033);
    for (const f of [-1, 1]) {
      box(0, 0.74, f * (length / 2 - 0.23), 0.46, 0.3, 0.49, 0x222528);
      for (const a of [-1, 1]) {
        box(f * 1.04, 0.56, a * base, 0.38, 0.54, 3.05, 0x34383b);
        for (const dz of [-1.04, 1.04])
          add(
            new T.CylinderGeometry(0.43, 0.43, 0.21, 14).rotateZ(Math.PI / 2),
            f * 0.78,
            0.43,
            a * base + dz,
            0x505456,
          );
      }
    }
    paint(parts);
    const offset = stock.reduce((n, item) => n + item.length, 0) + length / 2;
    stock.push({ car: parts.finish(), offset, base, length });
  }
  const body = freight ? 0x25736e : 0xc2382c;
  vehicle(17, 5.25, ({ box, glass, root }) => {
    box(0, 2.39, 0, 2.93, 2.99, 16.33, body, 0.27);
    box(0, 3.84, 0, 2.68, 0.47, 15.92, 0x686767, 0.19);
    box(0, 1.56, 0, 2.96, 0.28, 16.41, 0xe6dfc9);
    for (const f of [-1, 1]) {
      for (const x of [-0.61, 0.61]) {
        box(x, 2.95, f * 8.18, 1.09, 0.93, 0.045, glass);
        box(
          x * 1.5,
          1.68,
          f * 8.23,
          0.29,
          0.29,
          0.14,
          f > 0 ? 0xffffca : 0x342e2c,
          true,
        );
      }
      for (const z of [-6.91, 6.91])
        box(f * 1.47, 2.97, z, 0.05, 0.91, 1.37, glass);
      for (let i = 0; i < 8; i++)
        box(f * 1.47, 2.48 + i * 0.117, 0, 0.052, 0.061, 9.64, 0x313d44);
      box(0, 4.14, 4.3 * f, 1.82, 0.22, 2.21, 0x363738);
      const badge = plate(
        freight ? "CARGO" : "ČD",
        1.14,
        0.36,
        "#ece4d3",
        "#21354c",
      );
      badge.position.set(0, 2.17, f * 8.23);
      badge.rotation.y = f > 0 ? 0 : Math.PI;
      root.add(badge);
    }
  });
  for (let i = 0; i < (freight ? 8 : 4); i++) {
    if (freight)
      vehicle(14.1, 4.45, ({ box }) => {
        const colour = [0x92513b, 0x775045, 0x505e63, 0x804332][i % 4];
        box(0, 1.92, 0, 2.82, 1.87, 13.43, colour);
        box(0, 2.86, 0, 2.6, 0.05, 13.1, 0x3d3b39);
        for (const f of [-1, 1]) {
          box(f * 1.41, 2.87, 0, 0.13, 0.12, 13.53, 0x493932);
          for (let j = -5; j <= 5; j++)
            box(f * 1.42, 1.93, j * 1.28, 0.116, 1.85, 0.13, colour);
          for (let j = 0; j < 5; j++)
            box(f * 1.5, 1.07 + j * 0.28, -6.03, 0.08, 0.04, 0.57, 0xd4b870);
        }
      });
    else
      vehicle(26.4, 9.5, ({ box, glass }) => {
        box(0, 2.4, 0, 2.82, 2.96, 25.9, 0xefe9d9, 0.14);
        box(0, 3.9, 0, 2.76, 0.66, 25.77, 0x818584, 0.32);
        box(0, 1.34, 0, 2.85, 0.55, 25.9, 0x285687);
        box(0, 2.78, 0, 2.85, 1.29, 25.93, 0x204376);
        for (const f of [-1, 1]) {
          for (let j = -5; j <= 5; j++)
            box(f * 1.434, 2.81, j * 1.94, 0.035, 0.94, 1.53, glass);
          for (const z of [-11.56, 11.56]) {
            box(f * 1.44, 2.18, z, 0.04, 2.44, 1.06, 0x2584b0);
            box(f * 1.47, 2.79, z, 0.04, 0.8, 0.69, glass);
          }
          box(0, 2.37, 13 * f, 1.5, 2.46, 0.42, 0x272d30);
        }
      });
  }
  return stock;
}

export function traffic(scene, mesh, lines, stops) {
  const clock = timetable(stops);
  const jobs = movements.map(([kind, ids, d, nose, speed, start, end]) => ({
    kind,
    d,
    nose,
    speed,
    start,
    end,
    path: pathFor(lines, ids),
    time: clock(d),
  }));
  const fleet = new Map();
  function build(kind) {
    if (kind === "express" || kind === "freight")
      return locomotiveTrain(scene, mesh, kind === "freight");
    const electric = kind === "electric";
    const unit = electric
      ? cityElefant(scene, mesh, ["S2  Nymburk", "S7  Praha hl.n."])
      : null;
    const cars = electric
      ? unit.cars
      : [railcar(scene, mesh, true, true), railcar(scene, mesh, false, true)];
    const length = electric ? spacing : 14.23;
    return cars.map((car, i) => ({
      car,
      length,
      base: electric ? 9.5 : 4.25,
      offset: (i + 0.5) * length,
      reverse: electric && i === 2,
      unit,
    }));
  }
  return (distance, hold, listener) => {
    const time = clock(distance) - Math.max(0, hold) * 3;
    for (const stock of fleet.values())
      for (const { car } of stock) car.visible = false;
    let closest = Infinity,
      passing = null;
    for (const { kind, d, nose, speed, start, end, path, time: meet } of jobs) {
      if (Math.abs(distance - d) > (kind === "freight" ? 1850 : 820)) continue;
      if (!fleet.has(kind)) fleet.set(kind, build(kind));
      const stock = fleet.get(kind);
      const min = stock.at(-1).offset + stock.at(-1).length / 2 + start,
        max = path.length - end;
      const raw = nose + (time - meet) * speed;
      const ramp = Math.min(65, (max - min) / 3);
      const ease = (x) => Math.max(0, x + ramp) ** 2 / (4 * ramp);
      const head =
        raw < min + ramp
          ? min + ease(raw - min)
          : raw > max - ramp
            ? max - ease(max - raw)
            : raw;
      const motion = T.MathUtils.clamp(
        (Math.min(raw - min, max - raw) + ramp) / (2 * ramp),
        0,
        1,
      );
      stock[0].unit?.setLine(d < 6000 ? "S2" : "S7");
      for (const { car, base, offset, reverse } of stock) {
        const rear = path.at(head - offset - base),
          front = path.at(head - offset + base);
        car.visible = true;
        car.position.copy(rear).lerp(front, 0.5).y += 0.46;
        car.lookAt(car.position.clone().add(front.sub(rear)));
        if (reverse) car.rotateY(Math.PI);
        car.userData.light.value =
          night.value || d === 4340 || d === 7390 ? 0 : 1;
        const range = car.position.distanceTo(listener);
        if (motion > 0 && range < closest) {
          closest = range;
          passing = {
            position: car.position,
            velocity: front.normalize().multiplyScalar(speed * motion),
            range,
          };
        }
      }
    }
    return passing;
  };
}

// Parked sets follow the same surveyed centrelines as moving traffic.
export function sidings(scene, mesh, lines) {
  for (const [id, nose, freight] of [
    [154, 340, false],
    [642, 336, true],
  ]) {
    const path = pathFor(lines, [id]);
    for (const { car, base, offset } of locomotiveTrain(scene, mesh, freight)) {
      const rear = path.at(nose - offset - base),
        front = path.at(nose - offset + base);
      car.position.copy(rear).lerp(front, 0.5).y += 0.46;
      car.lookAt(car.position.clone().add(front.sub(rear)));
    }
  }
}
