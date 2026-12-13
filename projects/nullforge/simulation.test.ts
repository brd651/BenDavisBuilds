import { test } from "node:test";
import assert from "node:assert/strict";
import { begin, tick, act, report, loose } from "./simulation.ts";
import { spawn, walk, cameraDistance } from "./movement.ts";
for (const level of [0, 1, 2])
  for (const choice of ["restrict", "approve"] as const)
    test("recovery " + choice + " " + level, () => {
      const s = begin(level),
        u = s.units[0];
      for (let i = 0; i < 400; i++) tick(s, 0.1, spawn());
      assert.ok(loose(s).length >= 5);
      act(s, "scan", u);
      act(s, "identify", u);
      act(s, choice);
      act(s, "audit");
      for (const b of loose(s)) act(s, "scan", b);
      act(s, "sweep");
      act(s, "cut");
      assert.ok(s.contained);
      act(s, "finish");
      assert.equal(s.result, "");
      for (const a of s.units.filter((a) => a.kind === "agent" && a.held))
        act(s, "repair", a);
      act(s, "finish");
      assert.ok(s.result.includes("uccess"));
      assert.equal(report(s).metrics.Containment, 100);
    });
test("partial, false positive, reconnection and reinfection", () => {
  const s = begin(2),
    [a, b] = s.units;
  tick(s, 1, spawn());
  act(s, "scan", a);
  act(s, "trust", a);
  act(s, "identify", a);
  act(s, "hold", b);
  act(s, "hold", a);
  act(s, "repair", a);
  assert.equal(a.held, false);
  act(s, "block");
  act(s, "hold", a);
  act(s, "cut");
  assert.equal(s.contained, 0);
  act(s, "audit");
  act(s, "sweep");
  tick(s, 1, spawn());
  act(s, "cut");
  act(s, "repair", a);
  act(s, "repair", b);
  act(s, "finish");
  assert.equal(s.result, "Partial success");
  assert.equal(report(s).metrics["Decision accuracy"], 50);
  assert.ok(report(s).metrics.Availability < 100);
});
test("timeout, abandonment and independent replay", () => {
  const s = begin(1);
  for (let i = 0; i < 2400; i++) tick(s, 0.1, spawn());
  assert.equal(s.result, "Failure");
  assert.ok(s.data < 100);
  const another = begin(1);
  act(another, "abandon");
  assert.equal(another.result, "Abandoned");
  assert.equal(begin(1).data, 100);
});
test("movement, camera obstruction and fall recovery", () => {
  const p = spawn();
  walk(p, new Set(["Space", "KeyW"]), 0.05);
  assert.ok(p.y > 0 && p.z > -5);
  p.x = 8;
  p.z = -3;
  assert.ok(cameraDistance(p) < 5);
  p.y = -9;
  walk(p, new Set(), 0.05);
  assert.deepEqual(p, spawn());
});
