import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { fit, standard, evaluate } from "./landing-fit.mjs";

const end = {
  axis: new Vector3(0, 200, 0),
  neighbor: new Vector3(0, 200, 15),
  dir: new Vector3(0, 0, -1),
  cross: new Vector3(1, 0, 0),
  lanes: 2,
  curb: 3.4,
  offset: 0,
};
const flat = () => 200;
test("leave a sound landing alone even if the median has no asphalt", () => {
  const road = (x) => (Math.abs(x) > 0.5 ? 200 : undefined);
  assert.deepEqual(fit(end, road, flat), standard);
});
test("reject a centreline-only connection and a false match on another level", () => {
  for (const road of [
    (x) => (Math.abs(x) < 0.5 ? 200 : undefined),
    () => 194,
  ]) {
    const plan = fit(end, road, flat);
    assert.equal(evaluate(end, plan, road, flat).issues.length, 2);
  }
});
test("both lanes must continue beyond the joint", () => {
  const road = (x, n) => (x < 0 || n <= 6 || n >= 9 ? 200 : undefined);
  const plan = fit(end, road, flat);
  assert(plan[0] >= 9);
  assert.deepEqual(evaluate(end, plan, road, flat).issues, []);
});
test("detect a bank in one lane even with both endpoints level", () => {
  const ground = ({ x, z }) => (x > 0 && z === -3 ? 201 : 200);
  assert.deepEqual(evaluate(end, standard, flat, ground).issues, [[1, "bank"]]);
});
