import { test } from "node:test";
import assert from "node:assert/strict";
import {
  begin,
  apply,
  route,
  decide,
  finish,
  policy,
  resolve,
  target,
  tick,
  report,
  threats,
} from "./simulation.ts";
import { episodes, circuits } from "./episodes.ts";
import { floor, blocked, spawn, walk, place } from "./movement.ts";
import {
  at,
  districts,
  facilities,
  routes,
  inside,
  outside,
} from "./scenario.ts";
for (const [id, e] of episodes.entries()) {
  for (const level of [0, 1, 2])
    for (const choice of [0, 1, 2]) {
      test(e.title + " / " + level + " / " + choice, () => {
        const s = begin(id, level, true);
        for (let i = 0; i < 330; i++) tick(s, 1, at(0), false);
        assert.equal(s.result, "");
        for (let i = 0; i < 3; i++) {
          assert.equal(target(s).room, e.rooms[i]);
          decide(s, e.checks[i][3]);
          assert.equal(s.steps, i);
          s.interview = true;
          decide(s, e.checks[i][3]);
        }
        s.mask = circuits[id].allow;
        route(s);
        policy(s, choice);
        for (const u of threats(s)) {
          apply(s, u, "scan");
          apply(s, u, "hold");
        }
        resolve(s);
        assert.equal(s.cut, 0);
        decide(s, e.checks[3][3]);
        assert.equal(threats(s).length, 1);
        apply(s, s.units[1], "scan");
        apply(s, s.units[1], "hold");
        resolve(s);
        assert(s.cut);
        finish(s);
        assert(!s.result);
        for (const u of s.units.slice(0, 4)) if (u.held) apply(s, u, "repair");
        finish(s);
        assert(s.result.includes("uccess"));
        if (choice === 2) assert.equal(s.result, "Partial success");
        assert.equal(report(s).metrics.Containment, 100);
      });
    }
  test(e.title + " / failure and reset", () => {
    const s = begin(id, 1);
    s.interview = true;
    decide(s, 1 - e.checks[0][3]);
    assert.equal(s.errors.length, 1);
    for (let i = 0; i < 1100; i++) tick(s, 1, at(0), false);
    assert.equal(s.result, "Failure");
    assert(!begin(id).result);
  });
}
test("area, destinations, sloped bridges and facility access", () => {
  let area = 0,
    old = 0;
  for (let x = -90; x <= 90; x += 0.5)
    for (let z = -90; z <= 90; z += 0.5) {
      if (!blocked({ x, z }, -1, false)) area += 0.25;
      if (
        [
          [0, 0],
          [36, 0],
          [-36, 0],
          [0, 36],
          [0, -36],
        ].some(([a, b]) => Math.hypot(x - a, z - b) <= 14) ||
        (Math.min(Math.abs(x), Math.abs(z)) < 3.6 &&
          Math.max(Math.abs(x), Math.abs(z)) < 36)
      )
        old += 0.25;
    }
  console.log({ area, old, ratio: area / old });
  for (const { a, b } of routes)
    assert(Number.isFinite(floor({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })));
  for (const place of outside) assert(!blocked(place, -1, false), place.name);
  for (const [i, f] of facilities.entries())
    for (const q of inside(i))
      assert(!blocked(q, i, false), f.name + " " + q.name);
});
test("motion and corrupt position recovery", () => {
  const p = spawn();
  walk(p, new Set(["Space", "KeyW"]), 0.05);
  assert(p.y > 0 && p.z > -17);
  p.y = NaN;
  walk(p, new Set(), 0.05);
  assert.deepEqual(p, spawn());
});
test("A released program can be compromised again and recovered", () => {
  const s = begin(1, 1);
  const bram = s.units[3];
  apply(s, bram, "scan");
  apply(s, bram, "hold");
  apply(s, bram, "repair");
  assert(bram.clean);
  tick(s, 91, at(0), false);
  assert(threats(s).includes(bram));
  assert.equal(bram.clean, false);
  apply(s, bram, "scan");
  apply(s, bram, "hold");
  apply(s, bram, "repair");
  assert.equal(bram.held, false);
  assert.equal(bram.infected, true);
});
test("Denying required paths and keeping everything open both fail", () => {
  const s = begin(0);
  s.steps = 3;
  for (const mask of [0, 31]) {
    s.mask = mask;
    route(s);
    policy(s, 0);
    assert.equal(s.policy, -1);
  }
  assert.equal(s.errors.length, 2);
});
