import test from "node:test";
import assert from "node:assert/strict";
import {
  act,
  create,
  demo,
  entries,
  phases,
  roles,
  seek,
  step,
} from "./simulation.ts";

function advance(s: ReturnType<typeof create>, rounds = 1) {
  for (let i = 0; i < rounds; i++)
    for (let f = 0; f < 240 && !s.outcome; f++) step(s, 0.125);
}
function findArchive(s: ReturnType<typeof create>) {
  const decoy = "root/users/echo/.garbage";
  assert.match(act(s, "select", 11, decoy), /Opened decoy/);
  act(s, "search", 11, "root/.workspace/.garbage/blueprint-archive.bin");
  assert.match(
    act(s, "select", 11, "root/.workspace/.garbage/blueprint-archive.bin"),
    /Selected/,
  );
}

test("catalog and authored references stay bounded", () => {
  assert.equal(phases.length, 13);
  assert.equal(roles.length, 5);
  assert.equal(create("explore").sections.length, 15);
  assert.ok(
    entries.filter((e) => e.path.endsWith(".garbage") && e.folder).length >= 4,
  );
  assert.match(
    entries.find((e) => e.path.endsWith("blueprint-archive.bin"))!.detail,
    /ballast fraud ledger/,
  );
});

test("fixed-step cinematic playback and chapter seek produce identical complete state", () => {
  const played = create("incident"),
    jumped = create("incident");
  advance(played, 12);
  seek(jumped, 12);
  assert.deepEqual(jumped, played);
  assert.equal(played.phase, 12);
  assert.equal(played.time, 360);
  assert.match(played.outcome, /playback complete/);
  const rewind = create("incident");
  advance(rewind, 7);
  seek(rewind, 3);
  const direct = create("incident");
  advance(direct, 3);
  assert.deepEqual(rewind, direct);
});

test("attacker needs a selected decoy, exact archive, relay checkpoint and transfer", () => {
  const s = create("hack", 0);
  assert.match(act(s, "decoy", 8), /decoy display/);
  assert.ok(s.points < 12);
  advance(s, 9);
  findArchive(s);
  assert.match(act(s, "download", 11), /started/);
  advance(s, 0); // use fixed 0.125-second frames below
  for (let i = 0; i < 48; i++) step(s, 0.125);
  assert.equal(s.evidence, 40);
  assert.match(act(s, "download", 11), /Use RELAY/);
  advance(s, 1);
  assert.equal(s.phase, 10);
  assert.equal(s.role, 3);
  assert.equal(s.relay, false);
  assert.match(act(s, "relay", 8), /Finch takes over/);
  assert.equal(s.relay, true);
  assert.match(act(s, "download", 11), /started/);
  for (let i = 0; i < 48; i++) step(s, 0.125);
  assert.equal(s.evidence, 100);
  assert.match(s.outcome, /Evidence recovered/);
  assert.equal(s.tanker, "safe");
});

test("Echo preserves one interrupted block and roles alter their action economy", () => {
  const s = create("hack", 1);
  advance(s, 9);
  findArchive(s);
  for (let i = 0; i < 192; i++) step(s, 0.125);
  act(s, "download", 11);
  for (let i = 0; i < 48; i++) step(s, 0.125);
  assert.equal(s.role, 3);
  assert.equal(s.echoUsed, true);
  assert.equal(s.evidence, 20);
  act(s, "relay", 8);
  assert.equal(s.relay, true);
  assert.equal(s.evidence, 20);
  const f = create("hack", 2),
    start = f.points;
  advance(f, 9);
  act(f, "search", 11, "garbage");
  assert.equal(f.points, start);
  const finch = create("hack", 3);
  finch.phase = 9;
  finch.selected = "root/.workspace/.garbage/blueprint-archive.bin";
  finch.relay = true;
  act(finch, "download", 11);
  assert.equal(finch.transfer, 60);
});

test("defender choice is gated by the vessel alert, finite points and has distinct outcomes", () => {
  const early = create("defend");
  assert.match(act(early, "secure vessel", 14), /vessel model is stable/);
  assert.equal(early.choice, "");
  advance(early, 8);
  assert.equal(early.tanker, "danger");
  assert.match(act(early, "secure vessel", 14), /secured/);
  assert.equal(early.evidence, 0);
  advance(early, 4);
  assert.match(early.outcome, /Training vessel secured/);
  const evidence = create("defend");
  advance(evidence, 8);
  assert.match(act(evidence, "preserve evidence", 14), /Evidence preserved/);
  advance(evidence, 4);
  assert.match(evidence.outcome, /risk remains unresolved/);
});

test("Cookie suppression expires and rabbit pressure grows without exceeding bounds", () => {
  const s = create("defend");
  advance(s, 3);
  assert.equal(s.sections[6].effect, "cookie");
  act(s, "cookie", 6);
  assert.equal(s.sections[6].effect, "normal");
  for (let i = 0; i < 96; i++) step(s, 0.125);
  assert.equal(s.sections[6].effect, "cookie");
  advance(s, 2);
  assert.equal(s.sections[1].effect, "rabbit");
  const before = s.sections[1].level;
  for (let i = 0; i < 80; i++) step(s, 0.125);
  assert.ok(s.sections[1].level > before);
  demo(s, "rabbit", 1);
  for (let i = 0; i < 500; i++) step(s, 0.125);
  for (const x of s.sections) assert.ok(x.level >= 0 && x.level <= 100);
  for (const n of [
    s.memory,
    s.health,
    s.cpu,
    s.evidence,
    s.points,
    s.transferTicks,
  ])
    assert.ok(Number.isFinite(n) && n >= 0);
});

test("exploration has no clock and demos remain local and bounded", () => {
  const s = create("explore");
  step(s, 100);
  assert.equal(s.time, 0);
  assert.equal(s.health, 100);
  demo(s, "rabbit", 1);
  step(s, NaN);
  assert.equal(s.sections[1].level, 70);
  assert.match(act(s, "inspect", 14), /Tanker control/);
});
