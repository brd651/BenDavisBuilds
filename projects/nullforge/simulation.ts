import {
  at,
  distance,
  facilities,
  districts,
  type Point,
  type Place,
} from "./scenario.ts";
import { episodes, circuits } from "./episodes.ts";
export function move(u: Point, d: Point, step: number) {
  const f = Math.min(1, step / Math.max(0.01, distance(u, d)));
  u.x += (d.x - u.x) * f;
  u.z += (d.z - u.z) * f;
}
export type Unit = Place & {
  kind: string;
  revealed: boolean;
  held: boolean;
  clean: boolean;
  freeze: number;
  home: Point;
  infected: boolean;
};
export function begin(id: number, level = 0, campaign = false) {
  const e = episodes[id];
  const units: Unit[] = [...e.minions, "guard", "boss"].map((kind, i) => {
    const home = at(e.zone, [-8, 8, 0, -5, 0][i], [2, 4, -6, -9, 6][i]);
    return {
      ...home,
      home,
      id: "enemy",
      index: i,
      name: i === 4 ? e.villain : ["Echo", "Flick", "Gale", "Bram"][i],
      kind,
      revealed: false,
      held: false,
      clean: false,
      freeze: 0,
      infected: i !== 3,
    };
  });
  return {
    id,
    level,
    campaign,
    units,
    elapsed: 0,
    steps: 0,
    interview: false,
    mask: 31,
    routed: false,
    policy: -1,
    damage: 0,
    loss: 0,
    leak: 0,
    pulses: 0,
    decisions: 0,
    errors: [] as string[],
    message: e.taunt,
    result: "",
    cut: 0,
    final: 0,
    segmented: 0,
    levelTime: 0,
    integrity: 100,
    alert: 0,
    breaches: 0,
    verified: false,
  };
}
export type State = ReturnType<typeof begin>;
export const threats = (s: State) =>
  s.units.filter((u) => u.kind !== "boss" && u.infected && !u.held && !u.clean);
export function target(s: State) {
  const e = episodes[s.id],
    room = e.rooms[s.steps];
  if (s.steps < 3)
    return {
      room,
      point: facilities[room],
      task:
        (s.interview
          ? "Inspect equipment"
          : "Interview " + facilities[room].person) +
        " • " +
        facilities[room].name,
    };
  const relay = at(e.zone, 0, -9);
  if (!s.routed)
    return {
      room: -1,
      point: relay,
      task:
        "Review " + e.effect + " paths at " + districts[e.zone].code + " relay",
    };
  if (s.policy < 0)
    return {
      room: -1,
      point: relay,
      task: "Set a control at " + districts[e.zone].code + " relay",
    };
  const live = threats(s);
  if (live.length)
    return {
      room: -1,
      point: live[0],
      task: "Scan and isolate • " + live.length + " threats",
    };
  if (!s.cut)
    return {
      room: -1,
      point: s.units[4],
      task: s.final
        ? "Break the last link at " + e.villain
        : "Confront " + e.villain,
    };
  const held = s.units.find((u) => u.held && u.kind !== "boss");
  return held
    ? {
        room: -1,
        point: held,
        task: "Restore " + held.name + " from a trusted copy",
      }
    : { room: -1, point: relay, task: "Verify service at the relay" };
}
export function tick(s: State, dt: number, p: Point, local: boolean) {
  if (s.result) return;
  s.elapsed += dt;
  if (s.cut) return;
  const e = episodes[s.id],
    speed = [0.58, 1, 1.45][s.level],
    t = (s.levelTime += dt * speed);
  if (t >= 1050 || s.damage >= 100 || s.leak >= 100 || s.loss >= 100) {
    s.result = "Failure";
    return;
  }
  if (s.id === 3 && s.policy < 0 && s.elapsed > s.segmented)
    s.loss += dt * speed * (0.012 + 0.018 * threats(s).length);
  if (s.policy === 2) s.loss += dt * 0.07;
  if (t > 60 && s.policy < 0 && s.elapsed > s.segmented) {
    s.damage += dt * speed * (s.id === 1 ? 0.092 : 0.045);
    if (s.id === 0 && !s.units[0].held) s.leak += dt * speed * 0.08;
    if (
      s.id === 4 &&
      !s.units[0].held &&
      distance(s.units[0], at(e.zone, 0, -9)) < 5
    )
      s.leak += dt * speed * 0.22;
    if (s.id === 2 && !s.units[0].revealed) s.loss += dt * speed * 0.055;
  }
  if (t > 90 * (s.pulses + 1)) {
    s.pulses++;
    s.alert++;
    s.message = e.villain + " • " + e.taunt;
    if (s.policy < 0 && s.elapsed > s.segmented) {
      const b = s.units[3];
      b.clean = false;
      b.infected = true;
      b.revealed = false;
      s.breaches++;
      if (s.id === 3 || s.id === 1) {
        const released = s.units.find((u) => u.held);
        if (released) released.held = false;
      }
    }
  }
  for (const u of s.units) {
    if (u.held || u.clean || s.elapsed < u.freeze) continue;
    const a = u.index * 2.1 + t * 0.6,
      k = u.kind;
    const chase =
      local &&
      distance(u, p) < (k === "drone" ? 12 : 7) &&
      u.infected &&
      k !== "boss" &&
      k !== "leech";
    let goal = chase
      ? p
      : { x: u.home.x + Math.sin(a) * 2, z: u.home.z + Math.cos(a) * 1.6 };
    if (k === "leech")
      goal = at(e.zone, 6 * Math.sin(t * 0.4), -6 + 4 * Math.cos(t * 0.4));
    if (k === "spy" && u.revealed && distance(p, u) < 3 && !u.held)
      goal = u.home;
    if (k === "boss")
      goal = at(e.zone, Math.sin(t * 0.5) * 3, 5 + Math.cos(t * 0.7));
    move(
      u,
      goal,
      dt *
        ({
          drone: 4.1,
          crawler: 3.2,
          leech: 2.4,
          spy: 1.8,
          guard: 1.45,
          agent: 1.9,
          boss: 2,
        }[k] ?? 2),
    );
    if (
      local &&
      u.infected &&
      distance(p, u) < 1.65 &&
      s.elapsed >= s.segmented
    )
      s.integrity -= dt * (k === "crawler" ? 12 : 6);
  }
  if (s.integrity <= 0) {
    s.damage += 12;
    s.integrity = 100;
    s.alert++;
    s.message = "Guardian recovery • network integrity lost";
    return "respawn";
  }
}
export function wrong(s: State, msg: string) {
  s.errors.push(msg);
  s.loss += 7;
  s.message = msg;
}
export function decide(s: State, index: number) {
  const q = episodes[s.id].checks[s.steps];
  if (!q || (s.steps < 3 && !s.interview)) return;
  s.decisions++;
  if (q[3] !== index) {
    wrong(s, q[4]);
    s.damage += 3;
    return;
  }
  s.message = q[4];
  s.steps++;
  s.interview = false;
  if (s.steps === 4) {
    s.final = 1;
    s.units[1].held = false;
    s.units[1].revealed = false;
    s.units[1].freeze = 0;
    s.message = "A final decoy escaped. Scan it and contain it again.";
  }
}
export function route(s: State) {
  if (s.steps < 3 || s.routed) return;
  const required = circuits[s.id].allow;
  if ((s.mask & required) !== required) {
    wrong(s, "Required service disconnected. Keep the legitimate paths.");
    return;
  }
  if (s.mask !== required) {
    s.damage += 3;
    wrong(s, "An unauthorized path remains open. Review the selected routes.");
    return;
  }
  s.routed = true;
  s.message = "Route verified. Select a persistent control.";
}
export function policy(s: State, n: number) {
  if (s.steps < 3 || s.cut || !s.routed) return;
  s.policy = n;
  s.message = episodes[s.id].controls[n];
  if (n === 2) {
    wrong(s, "A blanket shutdown stranded healthy users.");
    s.loss += 17;
  } else if (n === 1) s.loss += 3;
}
export function resolve(s: State) {
  if (s.policy < 0 || threats(s).length || !s.final) return;
  s.cut = s.elapsed || 0.01;
  // The antagonist departs. Only recovered residents rejoin the city.
  s.units[4].infected = false;
  s.message = episodes[s.id].exit;
}
export function apply(s: State, u: Unit, action: "scan" | "hold" | "repair") {
  if (u.clean) {
    s.message = u.name + " is already back on duty.";
    return;
  }
  if (u.kind === "boss") {
    s.message = target(s).task;
    return;
  }
  if (action === "scan") {
    u.revealed = true;
    u.freeze = s.elapsed + 7;
    s.message =
      u.name +
      (u.infected
        ? " • unauthorized " + episodes[s.id].effect
        : " • verified worker");
    return;
  }
  if (action === "hold") {
    if (!u.revealed) {
      u.freeze = s.elapsed + 4;
      s.message = "Temporary field • scan before isolation";
      return;
    }
    if (!u.infected) {
      wrong(s, "Isolated a legitimate worker.");
      u.held = true;
      return;
    }
    u.held = true;
    s.message =
      u.name + " isolated. Underlying cause still requires verification.";
    return;
  }
  if (u.infected && !s.cut) {
    u.held = false;
    wrong(s, "Restoration before containment caused reinfection.");
    return;
  }
  u.held = false;
  u.clean = true;
  u.infected = false;
  s.message = u.name + " back on duty.";
}
export function finish(s: State) {
  if (!s.cut || s.units.some((u) => u.held && u.kind !== "boss")) return;
  s.verified = true;
  s.result =
    s.loss >= 20 ||
    s.damage >= 30 ||
    s.leak >= 15 ||
    s.errors.length > [2, 1, 0][s.level]
      ? "Partial success"
      : "Success";
}
export function report(s: State) {
  const metrics = {
    "Decision accuracy": (100 * s.steps) / Math.max(1, s.decisions),
    Containment: s.cut
      ? 100
      : Math.min(80, (4 - threats(s).length) * 12 + (s.policy >= 0 ? 20 : 0)),
    Availability: Math.max(0, 100 - s.loss),
    "Data protected": Math.max(0, 100 - s.leak),
    Integrity: Math.max(0, 100 - s.damage),
    Efficiency: s.cut
      ? Math.max(0, 100 - s.cut * 0.045 - s.errors.length * 5)
      : 0,
  };
  return {
    metrics,
    score: Math.round(Object.values(metrics).reduce((a, b) => a + b) / 6),
  };
}
