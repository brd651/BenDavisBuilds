import type { Effect, Entry, Mode, State } from "./model.ts";
import { bankNames } from "./model.ts";

export const roles = [
  { name: "Switch", skill: "Archive transfers use one fewer action" },
  { name: "Echo", skill: "Salvage part of one interrupted block" },
  { name: "Fathom", skill: "Searches cost no action points" },
  { name: "Finch", skill: "Receive 60% per transfer block" },
  { name: "Static", skill: "Decoys cost one point and delay a trace" },
];
export const phases = [
  "Night shift",
  "Incoming lines",
  "Local disturbances",
  "Cookie event",
  "Broken sign-ins",
  "Replication",
  "Countermeasure",
  "Trace response",
  "Remote chorus",
  "Search the waste directories",
  "The kernel",
  "Power down",
  "Afterimage",
];
const dirs = [
  ["root/etc/access.map", "Authentication policy index", false],
  ["root/admin/queue", "Administrative work queue", true],
  ["root/ledger/quarterly", "Consolidated mineral accounts", true],
  ["root/data/seismic/1974", "Seismic survey archive", true],
  ["root/users/staff/index", "Staff user directory", true],
  ["root/.overlay/system.map", "Overlay mount table", false],
  ["root/memory/pagefile", "Simulated page allocation", false],
  ["root/scheduler/priority", "Process scheduling table", false],
  ["root/comms/relay.index", "Relay station directory", true],
  ["root/network/nodes", "Remote node registry", true],
  ["root/storage/volumes", "Attached volume catalog", true],
  ["root/.workspace/.garbage", "Quietly retired workspace objects", true],
  ["root/system/command.map", "System command processor map", false],
  ["root/system/kernel.index", "Core process map", false],
  ["root/sim/tanker/ballast.model", "Training vessel balance model", false],
] as const;
export const entries: Entry[] = dirs.flatMap(
  ([path, detail, folder], bankId) => [
    { bankId, path, detail, folder },
    ...(folder
      ? [
          {
            bankId,
            path: path + "/readme.idx",
            detail: "Directory note",
            folder: false,
          },
          {
            bankId,
            path: path + "/cache.001",
            detail: "Rebuildable index",
            folder: false,
          },
        ]
      : []),
  ],
);
entries.push(
  {
    bankId: 11,
    path: "root/.workspace/.garbage/quarterly-cache.idx",
    detail: "Decoy, compressed ledger cache",
    folder: false,
  },
  {
    bankId: 11,
    path: "root/.workspace/.garbage/relay-fragment.tmp",
    detail: "Partial routing record",
    folder: false,
  },
  {
    bankId: 11,
    path: "root/.workspace/.garbage/blueprint-archive.bin",
    detail: "Concealed ballast fraud ledger and signed transfer orders",
    folder: false,
  },
  {
    bankId: 11,
    path: "root/.workspace/.garbage/thumbnail.old",
    detail: "Decoy, image preview",
    folder: false,
  },
  {
    bankId: 8,
    path: "root/comms/relay.index/east-04",
    detail: "Incoming simulated relay, local scenario only",
    folder: false,
  },
  {
    bankId: 14,
    path: "root/sim/tanker/ballast.model/checksum",
    detail: "Simulation checksum, no vessel connection",
    folder: false,
  },
  {
    bankId: 11,
    path: "root/users/echo/.garbage",
    detail: "Echo's private waste directory",
    folder: true,
  },
  {
    bankId: 11,
    path: "root/volumes/archive/.garbage",
    detail: "Detached archive volume waste directory",
    folder: true,
  },
  {
    bankId: 11,
    path: "root/admin/snapshot/.garbage",
    detail: "Administration snapshot waste directory",
    folder: true,
  },
);
const cap = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const say = (s: State, msg: string) => {
  s.history.unshift(
    [Math.floor(s.time / 60), Math.floor(s.time % 60)]
      .map((n) => String(n).padStart(2, "0"))
      .join(":") +
      "  " +
      msg,
  );
  if (s.history.length > 48) s.history.length = 48;
};
export function create(mode: Mode, role = 0): State {
  const s: State = {
    mode,
    time: 0,
    phase: 0,
    elapsed: 0,
    sections: bankNames.map(() => ({
      effect: "normal",
      level: 0,
      offline: false,
      since: 0,
    })),
    memory: 84,
    cpu: 12,
    health: 100,
    sessions: 1,
    tanker: "safe",
    evidence: 0,
    history: [],
    role: Math.max(0, Math.min(4, role | 0)),
    objective:
      mode === "defend"
        ? "Keep the core available. Contain the incident, then choose whether to secure the training vessel or preserve evidence."
        : mode === "hack"
          ? "Search the terminal banks and simulated waste directories. Recover the archive and keep a relay ready."
          : mode === "incident"
            ? "Observe the exchange hall incident. You can pause, inspect, or steer the camera."
            : "Explore the exchange hall and browse local file indexes from the operator terminals.",
    outcome: "",
    relay: false,
    decisions: 0,
    defenses: 0,
    points: mode === "hack" ? 12 : mode === "defend" ? 10 : 0,
    transfer: 0,
    transferTicks: 0,
    choice: "",
    echoUsed: false,
    selected: "",
    decoyDone: false,
    cookieSuppressedUntil: 0,
  };
  say(
    s,
    mode === "incident"
      ? "A new shift begins. Relay lamps are steady."
      : mode === "explore"
        ? "Exploration session ready. No clock, no escalation."
        : mode === "hack"
          ? "Five local operators are standing by."
          : "Operator console ready. Training vessel remains in simulation.",
  );
  return s;
}
function set(s: State, d: number, effect: Effect, level: number) {
  const x = s.sections[d];
  if (!x) return;
  x.effect = effect;
  x.level = cap(level);
  x.offline = effect === "shutdown" || effect === "isolate";
  x.since = s.time;
}
function applyPhase(s: State, p: number) {
  switch (p) {
    case 1:
      set(s, 8, "incoming", 16);
      set(s, 9, "incoming", 20);
      s.sessions = 5;
      say(s, "Two remote relay groups appear on the perimeter.");
      break;
    case 2:
      set(s, 4, "pirate", 14);
      set(s, 2, "pirate", 8);
      say(s, "A few operator displays redraw without warning.");
      break;
    case 3:
      set(s, 6, "cookie", 32);
      s.memory = cap(s.memory - 10);
      say(
        s,
        "An animated blue clockwork visitor begins asking every terminal for a biscuit.",
      );
      break;
    case 4:
      set(s, 0, "zero", 56);
      set(s, 5, "zero", 48);
      set(s, 1, "zero", 26);
      say(s, "Sign-in and overlay indexes stop answering consistently.");
      break;
    case 5:
      set(s, 1, "rabbit", 70);
      set(s, 6, "rabbit", 64);
      s.memory = cap(s.memory - 17);
      s.cpu = cap(s.cpu + 24);
      say(s, "Small paper rabbits multiply across the administration queue.");
      break;
    case 6:
      if (s.mode === "incident") s.defenses++;
      set(s, 1, "flu", 38);
      set(s, 6, "flu", 36);
      s.memory = cap(s.memory + 8);
      say(s, "A Flu Shot repair routine enters through the service lanes.");
      break;
    case 7:
      set(s, 8, "trace", 44);
      set(s, 9, "trace", 42);
      say(s, "The command processor starts tracing relay timing.");
      break;
    case 8:
      set(s, 2, "gpi", 55);
      set(s, 3, "fsi", 58);
      set(s, 9, "gpi", 62);
      s.sessions = 24;
      s.tanker = "danger";
      if (s.mode === "defend") s.health = cap(s.health - 12);
      say(
        s,
        "A wider chorus of simulated remote anomalies arrives. The training vessel raises an alert.",
      );
      break;
    case 9:
      set(s, 11, "corrupt", 35);
      if (s.mode === "incident") {
        s.selected = "root/.workspace/.garbage/blueprint-archive.bin";
        s.evidence = 0;
        say(
          s,
          "A signed ledger links falsified ballast records to an internal transfer order.",
        );
      } else
        say(s, "A crowded set of waste directories opens in the file browser.");
      break;
    case 10:
      set(s, 13, "kernel", 64);
      set(s, 12, "kernel", 54);
      s.cpu = cap(s.cpu + 24);
      if (s.mode === "defend") s.health = cap(s.health - 12);
      if (s.mode === "incident") {
        s.role = 3;
        s.relay = true;
        s.transfer = 0;
        s.evidence = 100;
        say(
          s,
          "The original search operator loses the line. Finch carries the signed ledger through the relay.",
        );
      } else if (s.mode === "hack") {
        const canResume = s.role === 1 && s.transferTicks > 0 && !s.echoUsed;
        s.role = 3;
        s.relay = false;
        s.echoUsed = canResume;
        if (!canResume) {
          s.transfer = 0;
          s.transferTicks = 0;
        } else {
          s.transfer = 20;
          s.transferTicks = Math.min(2, s.transferTicks);
        }
        say(
          s,
          "Switch loses the line. Finch receives the archive path. The new relay needs an operator handoff.",
        );
      } else say(s, "The central processor begins to lose timing coherence.");
      break;
    case 11:
      s.memory = cap(s.memory - 25);
      s.health = cap(s.health - 20);
      say(
        s,
        "A staged shutdown begins. Vessel control reports " + s.tanker + ".",
      );
      break;
    case 12:
      if (s.mode === "incident") s.tanker = "safe";
      say(s, "The hall settles into emergency light. A brief silence follows.");
      break;
  }
}
export function step(s: State, dt: number): void {
  if (!Number.isFinite(dt) || dt <= 0 || s.outcome) return;
  if (s.mode === "explore") return;
  dt = Math.min(dt, 1);
  s.time += dt;
  if (s.mode === "incident") {
    const p = Math.min(12, Math.floor(s.time / 30));
    if (p > s.phase) {
      for (let i = s.phase + 1; i <= p; i++) applyPhase(s, i);
      s.phase = p;
    }
    s.elapsed = s.time % 30;
    if (s.phase === 9 && s.elapsed >= 17 && !s.relay) {
      s.relay = true;
      s.role = 3;
      say(
        s,
        "Finch accepts the partial record and resumes the evidence relay.",
      );
    }
    if (s.phase === 9)
      s.evidence =
        s.elapsed < 17
          ? Math.min(40, Math.round(s.elapsed * 4))
          : Math.min(100, 40 + Math.floor((s.elapsed - 17) * 4.62));
    if (s.phase === 10 && s.elapsed >= 20) s.tanker = "safe";
    if (s.phase >= 11) {
      const collapsed = Math.min(15, Math.floor((s.time - 330) / 2));
      s.sections.forEach((x, i) => {
        if (i < collapsed && !x.offline) {
          x.effect = "shutdown";
          x.offline = true;
          x.since = s.time;
        }
      });
      if (s.phase === 12 && s.time >= 360) {
        s.health = 0;
        s.sessions = 0;
        s.outcome =
          "Incident playback complete. The scenario is ready to inspect or replay.";
      }
    }
  } else {
    s.elapsed += dt;
    if (s.mode === "hack") {
      if (s.phase < 12 && s.elapsed >= 30) {
        s.elapsed -= 30;
        s.phase++;
        applyPhase(s, s.phase);
      }
      if (s.transferTicks > 0) {
        s.transferTicks = Math.max(0, s.transferTicks - dt);
        if (s.transferTicks === 0) {
          s.evidence = cap(s.evidence + (s.transfer || 40));
          s.transfer = 0;
          say(
            s,
            "The relayed archive packet arrived. Check its signature before continuing.",
          );
          if (s.evidence >= 100) {
            s.tanker = "safe";
            s.outcome =
              "Evidence recovered. Training vessel simulation secured.";
            say(
              s,
              "The archive is intact and the fictional vessel model returns to safe balance.",
            );
          }
        }
      } else if (s.time >= 360) {
        s.outcome =
          s.tanker === "safe"
            ? "Vessel secured. Evidence transfer incomplete."
            : "Simulation ended with system damage";
        s.health = cap(s.health - 20);
        say(
          s,
          "The simulated deadline closes. The training model records the final operator choices.",
        );
      }
    } else if (s.mode === "defend") {
      if (s.elapsed >= 30) {
        s.elapsed -= 30;
        s.phase = Math.min(12, s.phase + 1);
        applyPhase(s, s.phase);
      }
      if (s.phase >= 12 && s.time >= 360) {
        s.outcome =
          s.health <= 25
            ? "Exchange hall stabilized with core damage"
            : s.choice === "vessel"
              ? "Training vessel secured. Evidence transfer incomplete."
              : s.choice === "evidence"
                ? "Evidence preserved. Training vessel risk remains unresolved."
                : "Shift ended without a vessel decision. Training vessel remains at risk.";
        say(
          s,
          "Operator shift complete. Review the decisions and system record.",
        );
      }
    }
  }
  const active = s.sections.reduce(
    (n, x) => n + (x.level > 0 && !x.offline ? x.level : 0),
    0,
  );
  if (s.sections[1].effect === "rabbit" || s.sections[6].effect === "rabbit") {
    for (const i of [1, 6])
      if (s.sections[i].effect === "rabbit")
        s.sections[i].level = cap(s.sections[i].level + dt * 0.7);
    s.memory = cap(s.memory - dt * 0.09);
  }
  if (
    s.cookieSuppressedUntil > 0 &&
    s.time >= s.cookieSuppressedUntil &&
    s.sections[6].effect === "normal"
  ) {
    s.sections[6].effect = "cookie";
    s.sections[6].level = 16;
    s.sections[6].since = s.time;
    s.cookieSuppressedUntil = 0;
    say(s, "The suppressed cookie gag reappears on one terminal bank.");
  }
  s.cpu =
    s.mode === "incident" && s.phase === 12
      ? 0
      : cap(8 + active * 0.085 + Math.sin(s.time * 0.18) * 2);
  const strain = active * 0.006;
  s.memory = cap(s.memory + dt * (0.018 - strain * 0.1));
  s.health = cap(s.health - dt * strain * 0.055);
  s.sections.forEach((x) => {
    if (
      x.effect === "pirate" &&
      x.level > 0 &&
      s.time - x.since > 24 &&
      !x.offline
    ) {
      x.level = cap(x.level - dt * 0.12);
      if (x.level === 0) x.effect = "normal";
    }
  });
}
export function act(
  s: State,
  action: string,
  bankId: number,
  path?: string,
): string {
  const d = Math.max(0, Math.min(14, bankId | 0)),
    target = s.sections[d];
  const key = action.trim().toLowerCase();
  if (key === "inspect") {
    const e = path
      ? entries.find((x) => x.path.toLowerCase() === path.toLowerCase())
      : undefined;
    return e
      ? `${e.path} · ${e.detail}`
      : `${bankNames[d]} · ${target.effect.toUpperCase()} · activity ${target.level}%${target.offline ? " · isolated" : ""}`;
  }
  if (key === "select") {
    if (s.mode === "hack") {
      if (s.phase < 9 && path?.includes("blueprint-archive.bin"))
        return "Search the simulated directories and let the incident advance before selecting this archive.";
      if (path?.includes("blueprint-archive.bin") && !s.decoyDone)
        return "Find and open one of the decoy waste directories before selecting the archive.";
      if (path && entries.some((x) => x.path === path)) {
        s.selected = path;
        if (path.endsWith(".garbage") && path !== "root/.workspace/.garbage") {
          s.decoyDone = true;
          s.decisions++;
          return `Opened decoy waste directory ${path}. Its index is now available.`;
        }
        return `Selected ${path}.`;
      }
      return "Select a listed local path from the directory browser.";
    }
    const e = path ? entries.find((x) => x.path === path) : undefined;
    return e
      ? `${e.path} · ${e.detail}`
      : `${bankNames[d]} · ${target.effect.toUpperCase()} · activity ${target.level}%`;
  }
  if (s.mode === "explore") {
    if (key === "reset") {
      const fresh = create("explore");
      Object.assign(s, fresh);
      return "Exploration state reset.";
    }
    if (key === "demo") {
      demo(s, "rabbit", d);
      return "A bounded local rabbit demonstration begins.";
    }
    return "Exploration remains open. Inspect a section or trigger a local demonstration.";
  }
  if (s.mode === "incident") {
    if (key === "pause") return "Playback paused by the viewer.";
    if (key === "advance") {
      seek(s, Math.min(12, s.phase + 1));
      return `Advanced to ${phases[s.phase]}.`;
    }
  }
  if (key === "search") {
    if (s.mode === "hack" && s.phase < 9)
      return "The search window is not open yet. Advance through the incoming relay and trace response first.";
    const searchCost = s.mode === "hack" && s.role === 2 ? 0 : 1;
    if (searchCost && s.points < searchCost)
      return "No action points remain. Your team can wait for the next round, or hand the objective to Finch.";
    const q = (path ?? "").toLowerCase();
    const hits = entries.filter(
      (x) =>
        x.path.toLowerCase().includes(q) || x.detail.toLowerCase().includes(q),
    );
    if (
      s.mode === "hack" &&
      q.includes("blueprint-archive.bin") &&
      !s.decoyDone
    )
      return "Select one of the three decoy .garbage directories first.";
    s.points -= searchCost;
    s.decisions++;
    const hidden = hits.some((x) => x.path.endsWith("blueprint-archive.bin"));
    if (path && entries.some((x) => x.path.toLowerCase() === q)) {
      s.selected = entries.find((x) => x.path.toLowerCase() === q)!.path;
      if (q.endsWith(".garbage") && q !== "root/.workspace/.garbage")
        s.decoyDone = true;
    }
    if (hidden) {
      say(
        s,
        "A signature match appears in the hidden archive. Select the exact entry to inspect its manifest.",
      );
    }
    return hits.length
      ? `${hits.length} local match${hits.length === 1 ? "" : "es"}${hidden ? " · archive signature found" : ""}.`
      : "No local entries match that search.";
  }
  if (key === "download" || key === "recover") {
    const chosen = s.selected;
    if (
      s.mode === "hack" &&
      s.phase >= 9 &&
      (!path || chosen === path) &&
      chosen === "root/.workspace/.garbage/blueprint-archive.bin"
    ) {
      if (s.evidence >= 40 && !s.relay)
        return "The first packet is staged. Use RELAY to hand the objective to Finch before continuing.";
      const cost = s.role === 0 ? 1 : 2;
      if (s.points < cost)
        return `${cost} action point${cost === 1 ? "" : "s"} needed for this transfer block. Advance time or hand off to Finch.`;
      if (s.transferTicks > 0) return "A transfer block is already running.";
      s.points -= cost;
      s.transferTicks = 6;
      s.transfer = s.role === 3 ? 60 : 40;
      s.decisions++;
      s.memory = cap(s.memory - 2);
      say(
        s,
        "A six-second transfer block begins. The trace can interrupt it before the packet arrives.",
      );
      return "Transfer block started. Protect the relay until the packet arrives.";
    }
    return "Select the archive entry in the simulated waste directory first.";
  }
  if (key === "relay" || key === "transfer") {
    if (s.mode === "hack" && s.phase >= 9 && s.evidence >= 40 && !s.relay) {
      s.role = 3;
      s.relay = true;
      s.points = Math.max(s.points, 4);
      if (!s.echoUsed) {
        s.transferTicks = 0;
        s.transfer = 0;
      }
      s.decisions++;
      say(
        s,
        "Finch confirms the relay token. The next transfer block is authorized.",
      );
      return "Finch takes over with four reserved action points. Completed evidence is preserved.";
    }
    if (s.mode === "hack" && s.phase >= 10 && s.role === 3 && !s.relay) {
      s.relay = true;
      s.points = Math.max(s.points, 4);
      s.decisions++;
      return "Finch confirms the relay token. The transfer can resume.";
    }
    return "The relay needs a verified archive fragment before handoff.";
  }
  if (s.mode === "hack") {
    if (key === "trace" || key === "decoy") {
      const cost = s.role === 4 ? 1 : 2;
      if (s.points < cost) return "No action points remain for a decoy.";
      s.points -= cost;
      set(s, d, "pirate", Math.max(0, target.level - 16));
      s.decisions++;
      s.decoyDone = true;
      s.selected =
        entries.find((x) => x.bankId === 11 && x.path.endsWith(".garbage"))
          ?.path ?? "";
      if (s.role === 4 && s.phase < 10) s.elapsed -= 4;
      return `A decoy display draws attention away from the search lane. ${s.points} action points remain.`;
    }
    if (key === "advance") {
      for (let i = 0; i < 240 && !s.outcome; i++) step(s, 0.125);
      return `Round advanced. ${phases[s.phase]} · ${s.points} action points remain.`;
    }
    return "Use search, download, relay, or a decoy display. Actions only affect this simulation.";
  }
  if (s.mode === "defend" && key === "advance") {
    for (let i = 0; i < 240 && !s.outcome; i++) step(s, 0.125);
    return `Round advanced. ${phases[s.phase]} · ${s.points} action points remain.`;
  }
  if (
    s.mode === "defend" &&
    (key === "secure vessel" || key === "preserve evidence")
  ) {
    if (s.phase < 8 || s.tanker !== "danger")
      return "The vessel model is stable. Resolve the active incident first.";
    if (s.choice)
      return `Decision recorded: ${s.choice}. It cannot be reversed during this run.`;
    if (s.points < 4)
      return "This decision requires four remaining action points.";
    s.points -= 4;
    s.choice = key === "secure vessel" ? "vessel" : "evidence";
    s.decisions++;
    if (key === "secure vessel") {
      s.tanker = "safe";
      set(s, 14, "recover", 0);
      s.evidence = 0;
      say(
        s,
        "Training vessel control is isolated. The evidence review is incomplete.",
      );
      return "Vessel simulation secured. The concealed evidence is no longer preserved in this run.";
    }
    s.evidence = 100;
    s.tanker = "danger";
    say(
      s,
      "Evidence integrity is preserved for review. The training vessel alarm remains active.",
    );
    return "Evidence preserved. The vessel remains at risk until the shift ends.";
  }
  if (
    s.mode === "defend" &&
    ["cookie", "antivirus", "flu", "isolate", "restore", "terminate"].includes(
      key,
    )
  ) {
    const costs: Record<string, number> = {
      cookie: 1,
      antivirus: 2,
      flu: 3,
      isolate: 2,
      restore: 2,
      terminate: 2,
    };
    if (s.points < costs[key])
      return `This action needs ${costs[key]} points. ${s.points} remain.`;
    const before = { defenses: s.defenses, decisions: s.decisions };
    const response = performDefense(s, key, d);
    if (s.decisions > before.decisions || s.defenses > before.defenses) {
      s.points -= costs[key];
      say(s, response);
    }
    return `${response} ${s.points} action points remain.`;
  }
  return "Select a section, then choose antivirus, Flu Shot, isolate, restore, terminate, or inspect.";
}
function performDefense(s: State, key: string, d: number): string {
  const target = s.sections[d];
  if (key === "cookie") {
    const x = s.sections[6];
    if (x.effect === "cookie") {
      x.level = 0;
      x.effect = "normal";
      s.memory = cap(s.memory + 6);
      s.cookieSuppressedUntil = s.time + 12;
      s.decisions++;
      return "Terminal gag suppressed for twelve seconds. Residual memory pressure remains.";
    }
    return "No cookie-demanding display is active. This action has no effect.";
  }
  if (key === "antivirus") {
    if (target.offline || target.level < 1)
      return "Select a damaged online section.";
    if (d !== 0 && d !== 5)
      return "Antivirus targets Authentication or Overlay files.";
    target.level = cap(target.level - 34);
    target.effect = target.level ? "antivirus" : "normal";
    s.defenses++;
    s.decisions++;
    s.memory = cap(s.memory + 4);
    return "A local scan removes part of the damaged index.";
  }
  if (key === "flu") {
    const i = s.sections.findIndex((x, n) => n !== 13 && x.effect === "rabbit");
    if (i < 0) return "No active replication path is available.";
    const x = s.sections[i];
    x.level = cap(x.level - 48);
    x.effect = x.level ? "flu" : "normal";
    s.memory = cap(s.memory + 8);
    s.defenses++;
    s.decisions++;
    return "Flu Shot reached the administration queue. Replication slows, though some work must be rebuilt.";
  }
  if (key === "isolate") {
    if (target.offline) return "This section is already isolated.";
    if (target.level < 1)
      return "This section is stable. Isolation would interrupt healthy service.";
    target.effect = "isolate";
    target.offline = true;
    s.sessions = Math.max(0, s.sessions - 2);
    s.health = cap(s.health - 1);
    s.defenses++;
    s.decisions++;
    return `${bankNames[d]} isolated. Its users lose service while neighboring sections remain online.`;
  }
  if (key === "restore") {
    if (target.offline || target.level > 0) {
      target.offline = false;
      target.level = 0;
      target.effect = "recover";
      target.since = s.time;
      s.health = cap(s.health + 4);
      s.memory = cap(s.memory + 5);
      s.defenses++;
      s.decisions++;
      return `${bankNames[d]} restored from baseline. Evidence and sessions remain unchanged.`;
    }
    return "Section is already at its baseline.";
  }
  if (s.sessions <= 1) return "No remote sessions to close.";
  const before = s.sessions;
  s.sessions = Math.max(1, s.sessions - 5);
  s.decisions++;
  s.health = cap(s.health - 2);
  return `Closed ${before - s.sessions} simulated sessions with visible service disruption.`;
}
export function seek(s: State, phase: number): void {
  const p = Math.max(0, Math.min(12, phase | 0));
  if (s.mode !== "incident") return;
  const fresh = create("incident", s.role),
    target = p * 30;
  while (fresh.time < target && !fresh.outcome)
    step(fresh, Math.min(0.125, target - fresh.time));
  Object.assign(s, fresh);
}
export function demo(s: State, effect: Effect, bankId: number): void {
  const d = Math.max(0, Math.min(14, bankId | 0));
  set(
    s,
    d,
    effect,
    effect === "rabbit"
      ? 70
      : effect === "shutdown"
        ? 100
        : ["normal", "recover"].includes(effect)
          ? 0
          : 38,
  );
  if (effect === "cookie" || effect === "saturation")
    s.memory = cap(s.memory - 12);
  if (effect === "congestion") s.cpu = cap(s.cpu + 30);
  if (effect === "incoming" || effect === "gpi" || effect === "fsi")
    s.sessions = cap(s.sessions + 3);
  if (effect === "trace") s.sessions = Math.max(1, s.sessions - 1);
  if (effect === "rabbit") {
    s.memory = cap(s.memory - 5);
    s.cpu = cap(s.cpu + 8);
  }
  if (effect === "flu" || effect === "antivirus" || effect === "recover")
    s.memory = cap(s.memory + 3);
  say(s, `Local ${effect} demonstration at ${bankNames[d]}.`);
}
