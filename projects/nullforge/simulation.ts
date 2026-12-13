import {
  distance,
  puppet,
  terminals,
  type Scenario,
  type Unit,
  type Point,
} from "./scenario.ts";
export function begin(level: number, scenario: Scenario = puppet) {
  return {
    scenario,
    level,
    units: structuredClone(scenario.units),
    time: 0,
    elapsed: 0,
    integrity: 100,
    availability: 100,
    data: 100,
    loss: 0,
    blocked: false,
    approval: false,
    restricted: false,
    proof: false,
    identified: false,
    review: false,
    contained: 0,
    wrong: [] as string[],
    actions: 0,
    answered: 0,
    correct: 0,
    alerts: 0,
    result: "",
    message: "Puppeteer • I only asked for a little more access.",
    ward: 0,
    firewall: 0,
    tracked: false,
  };
}
export type State = ReturnType<typeof begin>;
export const safe = (s: State) => s.restricted || s.approval || s.blocked;
export const loose = (s: State) =>
  s.units.filter((u) => u.active && u.bad && !u.held && u.kind !== "puppeteer");
export function objective(s: State) {
  if (!s.identified)
    return (
      "Inspect the agent requesting an export" +
      (s.level === 0 ? " • E at Echo, north in AI01" : "")
    );
  if (s.level === 2 && !s.review) return "Audit the MCP station";
  if (!safe(s))
    return (
      "Restrict tools or require approval" +
      (s.level === 0 ? " • E at Policy desk" : "")
    );
  if (!s.contained)
    return loose(s).length
      ? "Contain active threats" +
          (s.level === 0 ? " • E at a suspect or use the MCP station" : "")
      : "Sever control at the Puppeteer";
  if (s.units.some((u) => u.kind === "agent" && (u.held || u.bad)))
    return (
      "Repair isolated agents" + (s.level === 0 ? " • E at each agent" : "")
    );
  return "Reconnect and verify at the MCP station";
}
export function move(u: Point, d: Point, step: number) {
  const f = Math.min(1, step / Math.max(0.01, distance(u, d)));
  u.x += (d.x - u.x) * f;
  u.z += (d.z - u.z) * f;
}
export function tick(s: State, dt: number, player: Point) {
  if (s.result) return;
  s.time += dt;
  s.loss += (100 - s.availability) * dt;
  if (s.contained) return;
  const last = s.elapsed,
    speed = [0.65, 1, 1.55][s.level];
  s.elapsed += dt * speed;
  const t = s.elapsed;
  if (t >= s.scenario.deadline || s.data <= 0 || s.integrity <= 0) {
    s.result = "Failure";
    return;
  }
  if (
    !safe(s) &&
    Math.floor(t / s.scenario.spread) > Math.floor(last / s.scenario.spread)
  ) {
    const victim = s.units.find((u) => !u.bad && !u.held && u.kind === "agent");
    if (victim) {
      victim.bad = true;
      victim.scanned = false;
      s.message = victim.name + " changed jobs. Check the new request.";
      s.alerts++;
    }
  }
  for (const [i, u] of s.units.entries()) {
    if (!u.active && t >= u.spawn) {
      u.active = true;
      s.message = u.kind + " detected in AI01";
      s.alerts++;
    }
    if (!u.active || u.held || !u.bad) continue;
    const target = terminals[s.scenario.zone * 3 + u.goal],
      near = distance(player, u);
    if (u.kind === "puppeteer") {
      u.x = Math.sin(t * 0.6) * 2;
      u.z = 41 + Math.cos(t * 0.6);
      continue;
    }
    const chasing = u.kind === "swarm" && near < 5 && s.time > s.ward;
    const evade = u.kind === "infiltrator" && near < 2 && !s.tracked;
    const dest = chasing
      ? player
      : evade
        ? { x: target.x + 3, z: target.z + 2 }
        : {
            x: target.x + Math.sin(t * 0.6 + i * 2) * 1.65,
            z: target.z + Math.cos(t * 0.6 + i * 2) * 1.65,
          };
    move(u, dest, dt * (u.kind === "agent" ? 0.35 : 1.6));
    if (chasing && near < 1.6 && !s.blocked) s.integrity -= dt * speed * 0.85;
    if (distance(u, target) < 2.4) {
      if (!safe(s) && s.firewall <= s.time)
        s.data -= dt * speed * (u.kind === "swarm" ? 0.12 : 0.42);
      s.integrity -= dt * speed * (s.restricted ? 0.03 : 0.14);
    }
  }
  s.integrity = Math.max(0, s.integrity);
  s.data = Math.max(0, s.data);
}
export function mistake(s: State, reason: string, cost = 8) {
  s.wrong.push(reason);
  s.availability = Math.max(0, s.availability - cost);
  return (s.message = reason);
}
export type Action =
  | "scan"
  | "identify"
  | "trust"
  | "audit"
  | "hold"
  | "restrict"
  | "approve"
  | "block"
  | "sweep"
  | "cut"
  | "repair"
  | "finish"
  | "firewall"
  | "shield"
  | "track"
  | "evidence"
  | "stabilize"
  | "abandon";
export function act(s: State, a: Action, u?: Unit) {
  if (s.result) return s.result;
  s.actions++;
  const say = (m: string) => (s.message = m);
  switch (a) {
    case "abandon":
      s.result = "Abandoned";
      break;
    case "scan":
      if (u) {
        u.scanned = true;
        return say(
          u.bad
            ? "Anomalous activity • " + u.name
            : "Signed local task • " + u.name,
        );
      }
      return say("No entity in range");
    case "identify":
    case "trust":
      if (!u?.scanned || u.kind !== "agent")
        return say("Inspect the event first");
      s.answered++;
      if ((a === "identify") !== u.bad)
        return mistake(
          s,
          "Incorrect classification. Check the source of authority.",
          4,
        );
      s.correct++;
      if (u.bad && !s.identified) {
        s.identified = true;
        for (const bot of s.units)
          if (bot.kind === "infiltrator" || bot.kind === "swarm")
            bot.active = true;
        return say(
          "Injection confirmed. The Puppeteer released a swarm. Secure the tool station.",
        );
      }
      return say(
        u.bad
          ? "Untrusted document triggered the export."
          : "Legitimate job verified.",
      );
    case "audit":
      s.review = true;
      return say(
        "Audit • Export requested outside summary scope. No approval attached.",
      );
    case "restrict":
      s.restricted = true;
      return say("Export grant revoked. Summary jobs still permitted.");
    case "approve":
      s.approval = true;
      return say("Independent approval required for every export.");
    case "block":
      if (!s.blocked) {
        s.blocked = true;
        return mistake(s, "Broad block interrupted valid jobs.", 22);
      }
      break;
    case "hold":
      if (!u || u.kind === "puppeteer") return say("Target a bot or agent.");
      u.held = true;
      if (!u.bad) return mistake(s, "Healthy agent isolated.");
      return say(u.name + " isolated.");
    case "sweep":
      if (!s.identified || !safe(s))
        return say("First identify the injection and enforce a policy.");
      for (const bot of loose(s))
        if (bot.kind !== "agent" || bot.scanned) bot.held = true;
      return say("Matched programs isolated. Inspect remaining agents.");
    case "cut":
      if (
        !s.identified ||
        !safe(s) ||
        loose(s).length ||
        (s.level === 2 && !s.review)
      )
        return say(objective(s));
      s.contained = Math.max(0.01, s.time);
      for (const b of s.units) if (b.kind !== "agent") b.held = true;
      return say("Puppeteer • No strings left... Restore the agents.");
    case "repair":
      if (!u || u.kind !== "agent") return say("Select an agent.");
      if (u.bad && !s.contained) {
        u.held = false;
        return mistake(s, "Premature restore. The Puppeteer reconnected.");
      }
      u.bad = false;
      u.held = false;
      u.scanned = true;
      return say(u.name + " restored from a trusted copy.");
    case "finish":
      if (
        !s.contained ||
        s.units.some((b) => b.kind === "agent" && (b.held || b.bad))
      )
        return say(objective(s));
      if (s.blocked && !s.restricted && !s.approval) s.restricted = true;
      s.blocked = false;
      s.availability = 100;
      s.result =
        s.data < 75 || s.integrity < 70 || s.wrong.length > [3, 1, 0][s.level]
          ? "Partial success"
          : "Success";
      break;
    case "firewall":
      s.firewall = s.time + 18;
      return say(
        "Firewall deployed • unauthorized flows blocked for 18 seconds.",
      );
    case "shield":
      s.ward = s.time + 10;
      return say("Protected for ten seconds.");
    case "track":
      s.tracked = true;
      return say("Routes marked. Infiltrator evasion disabled.");
    case "evidence":
      s.proof = true;
      s.review = true;
      return say("Evidence preserved • unsigned export request.");
    case "stabilize":
      s.integrity = Math.min(100, s.integrity + 12);
      return say("Capacity rebalanced.");
  }
  return say(s.result || "Already active");
}
export function report(s: State) {
  const detection = s.answered ? (100 * s.correct) / s.answered : 0,
    availability = 100 - s.loss / Math.max(0.01, s.time),
    containment = s.contained
      ? 100
      : Math.min(
          90,
          (safe(s) ? 30 : 0) +
            (s.identified ? 20 : 0) +
            s.units.filter((u) => u.held && u.bad).length * 5,
        ),
    efficiency = s.contained
      ? Math.max(
          0,
          100 -
            s.contained * [0.2, 0.35, 0.55][s.level] -
            Math.max(0, s.actions - 10) -
            s.wrong.length * 6,
        )
      : 0;
  const metrics = {
    "Decision accuracy": detection,
    Containment: containment,
    Availability: availability,
    "Data protected": s.data,
    Integrity: s.integrity,
    Efficiency: efficiency,
  };
  return {
    metrics,
    score: Math.round(Object.values(metrics).reduce((a, b) => a + b) / 6),
  };
}
