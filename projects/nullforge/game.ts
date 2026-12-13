import { renderer } from "./render.ts";
import {
  act,
  begin,
  tick,
  objective,
  loose,
  report,
  safe,
  type State,
  type Action,
} from "./simulation.ts";
import { spawn, walk, ground } from "./movement.ts";
import {
  roles,
  districts,
  terminals,
  distance,
  difficulties,
  puppet,
  type Point,
  type Unit,
} from "./scenario.ts";
import { play, unlock } from "./audio.ts";
const one = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = one<HTMLCanvasElement>("#world"),
  panel = one("main"),
  hud = one("#hud"),
  items = one("#items"),
  radar = one<HTMLCanvasElement>("#radar").getContext("2d")!;
const storage = "bdb.nullforge.v1.";
function read<T>(k: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(storage + k) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function write(k: string, value: unknown) {
  try {
    localStorage.setItem(storage + k, JSON.stringify(value));
  } catch {
    one("#toast").textContent = "Local saving unavailable";
  }
}
const defaults = {
  motion: matchMedia("(prefers-reduced-motion:reduce)").matches,
  shake: false,
  sensitivity: 1,
  resolution: 1,
  effects: 0.55,
  ambient: 0.28,
  level: 0,
};
const stored = read("settings", defaults);
const options = { ...defaults };
for (const key of [
  "effects",
  "ambient",
  "resolution",
  "sensitivity",
  "level",
] as const) {
  const v = stored[key];
  if (
    Number.isFinite(v) &&
    v >= 0 &&
    v <= (key === "level" || key === "sensitivity" ? 2 : 1)
  ) {
    options[key] =
      key === "level"
        ? Math.floor(v)
        : key === "resolution"
          ? Math.max(0.5, v)
          : key === "sensitivity"
            ? Math.max(0.2, v)
            : v;
  }
}
for (const key of ["motion", "shake"] as const)
  if (typeof stored[key] === "boolean") options[key] = stored[key];
const actions: Action[][] = [
  ["scan", "firewall", "block", "restrict", "shield"],
  ["scan", "track", "hold", "evidence", "sweep"],
  ["scan", "approve", "audit", "restrict", "repair"],
  ["scan", "restrict", "hold", "repair", "stabilize"],
];
type Target = Point & { name: string; note?: string; kind?: string };
export function start() {
  const view = renderer(canvas);
  view.scale(options.resolution);
  let mode = "",
    p = spawn(),
    role = 0,
    slot = 0,
    sim: State | undefined,
    clock = 0,
    film = 0,
    cast = 0,
    speed = 0,
    toast = 0,
    saveAt = 0,
    soundAt = 0,
    foot = 0,
    target: Target | undefined,
    zone = 0;
  const keys = new Set<string>();
  const sound = (id: Parameters<typeof play>[0]) => play(id, options.effects);
  const notify = (msg: string) => {
    one("#toast").textContent = msg;
    toast = 5;
  };
  function save() {
    write("save", { p, role, sim });
  }
  function screen(
    id: string,
    title = "",
    tag = "Nullforge  /  Inside the System",
  ) {
    mode = id;
    keys.clear();
    items.replaceChildren();
    panel.hidden = id === "play";
    hud.hidden = !panel.hidden;
    one("h1").textContent = title;
    one("#tag").textContent = tag;
    one("section").scrollTop = 0;
    if (!panel.hidden && document.pointerLockElement)
      document.exitPointerLock();
  }
  function text(value: string) {
    const el = document.createElement("p");
    el.textContent = value;
    items.append(el);
  }
  function button(label: string, fn: () => void, disabled = false) {
    const el = document.createElement("button");
    el.textContent = label;
    el.disabled = disabled;
    el.onclick = () => {
      unlock();
      sound("packet");
      fn();
    };
    items.append(el);
    if (
      !disabled &&
      !items.querySelector("button:not(:disabled):not(:last-child)")
    )
      el.focus({ preventScroll: true });
  }
  function link(label: string, url: string) {
    const el = document.createElement("a");
    el.href = url;
    el.textContent = label;
    items.append(el);
  }
  const resume = () => {
    screen("play");
    updateHud();
    save();
  };
  function enter() {
    film = 0;
    resume();
    if (sim) notify(sim.message);
  }
  function menu() {
    p = spawn();
    sim = undefined;
    speed = 0;
    cast = 0;
    screen("menu", "Nullforge", "Inside the System   /   Alpha 0.1");
    text("A cybersecurity adventure in five digital districts.");
    const saved = read<{ p: typeof p; role: number; sim?: State } | null>(
      "save",
      null,
    );
    const session = saved?.sim;
    const valid =
      saved &&
      Number.isInteger(saved.role) &&
      roles[saved.role] &&
      saved.p &&
      Object.keys(spawn()).every((k) =>
        Number.isFinite(saved.p[k as keyof typeof p]),
      ) &&
      (!session ||
        (session.scenario?.id === puppet.id &&
          Array.isArray(session.wrong) &&
          Array.isArray(session.units) &&
          session.units.length === puppet.units.length &&
          session.units.every(
            (u, i) =>
              u?.kind === puppet.units[i].kind && Number.isFinite(u.x + u.z),
          ) &&
          difficulties[session.level] &&
          Number.isFinite(session.time + session.elapsed)));
    button("New Game", () => choose(() => brief(menu)));
    button(
      "Continue",
      () => {
        if (valid && saved) {
          p = { ...spawn(), ...saved.p };
          role = saved.role;
          sim = saved.sim;
          if (sim) sim.scenario = puppet;
          enter();
        } else menu();
      },
      !valid,
    );
    button("Character Selection", () => choose(menu));
    button("Free Roam", () => {
      p = spawn();
      sim = undefined;
      enter();
      notify("M for travel • E to talk • Drag to look around");
    });
    button("Simulation Selection", () => brief(menu));
    button("Settings", () => settings(menu));
    button("Controls", () => controls(menu));
    button("About", () => {
      screen("info", "About");
      text(
        "A fictional city inspired by the Nullforge homelab. Everything here runs locally with authored events and synthetic data. One autosave is shared by your runs. Starting a new run replaces it.",
      );
      button("Back", menu);
      link("Visit the public lab", "https://lab.bendavisbuilds.com/");
      link("Babylon.js • Apache 2.0", "./license.txt");
    });
    link("Return to Projects", "/");
  }
  function choose(next: () => void) {
    screen("choose", roles[role].name, "Select your character");
    text(roles[role].line + "\n" + roles[role].skills.join(" • "));
    roles.forEach((r, i) =>
      button((role === i ? "✓ " : "") + r.name, () => {
        role = i;
        slot = 0;
        choose(next);
      }),
    );
    button("Confirm", next);
    button("Main menu", menu);
  }
  function controls(back: () => void) {
    screen("info", "Controls");
    text(
      "W A S D   Move     Shift   Sprint     Space   Jump\nDrag or arrows   Look     Wheel or + / −   Zoom\nE   Talk, inspect or use a terminal\n1–4   Select skill     F   Use selection\nQ   Fifth skill     M   Map and fast travel\nTab   Objectives     Esc   Pause or close\nUse E for shared defenses with any character. Menus pause the incident clock.",
    );
    button("Back", back);
  }
  function settings(back: () => void) {
    screen("settings", "Settings");
    for (const [key, title, max] of [
      ["sensitivity", "Mouse speed", 2],
      ["resolution", "Render scale", 1],
      ["effects", "Effects", 1],
      ["ambient", "Ambience", 1],
      ["motion", "Reduce motion", 0],
      ["shake", "Camera shake", 0],
    ] as const) {
      const label = document.createElement("label"),
        input = document.createElement("input");
      label.textContent = title;
      label.append(input);
      items.append(label);
      if (key === "motion" || key === "shake") {
        input.type = "checkbox";
        input.checked = options[key];
        input.onchange = () => (options[key] = input.checked);
      } else {
        input.type = "range";
        input.step = ".05";
        input.min =
          key === "resolution" ? ".5" : key === "sensitivity" ? ".2" : "0";
        input.max = String(max);
        input.value = String(options[key]);
        input.oninput = () => {
          options[key] = input.valueAsNumber;
          view.scale(options.resolution);
        };
      }
    }
    button("Save settings", () => {
      write("settings", options);
      back();
    });
  }
  function brief(back: () => void) {
    screen("brief", puppet.title, "Simulation selection / 01");
    text(puppet.brief);
    difficulties.forEach((d, i) =>
      button((options.level === i ? "✓ " : "") + d, () => {
        options.level = i;
        brief(back);
      }),
    );
    text(
      [
        "Guided response • slower escalation",
        "Short prompts • standard clock",
        "Audit required • fast escalation",
      ][options.level],
    );
    button("Start simulation", () => {
      write("settings", options);
      sim = begin(options.level);
      p = spawn();
      film = 0;
      toast = 0;
      sound("alert");
      if (options.motion) enter();
      else {
        screen("arrival", "AI01 breach", "Emergency broadcast");
        text(sim.message);
        button("Skip arrival", enter);
      }
    });
    button("Back", back);
  }
  function pause() {
    screen("pause", "Paused");
    save();
    button("Resume", resume);
    button("Controls", () => controls(pause));
    button("Settings", () => settings(pause));
    button("World map", map);
    button("Respawn", () => {
      p = spawn();
      resume();
    });
    if (sim) button("Abandon mission", () => action("abandon"));
    else button("Simulations", () => brief(pause));
    button("Save and exit", menu);
  }
  function map() {
    screen("map", "World map", "Select a destination");
    text(
      "North • Intelligence\nWest • Compute    Center • Control    East • Border\nSouth • Watchtower",
    );
    districts.forEach((d) =>
      button(d.name, () => {
        p = { ...spawn(), x: d.x, z: d.z - 8 };
        resume();
      }),
    );
    button("Close", resume);
  }
  function finish(s: State) {
    const { score, metrics } = report(s);
    sound(s.result.includes("uccess") ? "success" : "failure");
    const best = Math.max(
      read("best", 0),
      s.result.includes("uccess") ? score : 0,
    );
    write("best", best);
    screen(
      "report",
      s.result,
      "After action   /   " + score + " points   /   Best " + best,
    );
    text(
      Object.entries(metrics)
        .map(([k, v]) => k + "   " + Math.round(v) + "%")
        .join("  •  ") +
        "\nTime to containment   " +
        (s.contained ? s.contained.toFixed(1) + "s" : "Uncontained"),
    );
    text(
      "Incorrect decisions   " +
        s.wrong.length +
        "\n" +
        [...new Set(s.wrong)].join("\n"),
    );
    text(
      (s.restricted
        ? "Revocation removed export rights. "
        : s.approval
          ? "Approval stopped automatic exports. "
          : s.blocked
            ? "Disconnection stopped both good and bad traffic. "
            : "Export rights stayed open. ") +
        (s.contained
          ? "Isolating the remaining programs broke control. "
          : "The control channel survived. ") +
        s.scenario.lesson,
    );
    sim = undefined;
    save();
    button("Free roam", resume);
    button("Replay", () => brief(menu));
    button("Main menu", menu);
    link("Explore the public lab", "https://lab.bendavisbuilds.com/");
  }
  function action(a: Action, u?: Unit) {
    if (!sim) return;
    const message = act(sim, a, u);
    cast = 1;
    sound(a === "scan" ? "scan" : a === "hold" ? "hold" : "field");
    if (sim.result) {
      finish(sim);
      return;
    }
    notify(message);
    resume();
  }
  function interact() {
    const obj = target;
    if (!obj) {
      notify("Move closer to the ring around a character or terminal.");
      return;
    }
    cast = 0.65;
    if (obj.name === "Dispatch" && !sim) return brief(resume);
    if (obj.name === "Navigation") return map();
    screen("interact", obj.name, "Local channel   /   " + districts[zone].name);
    const s = sim,
      u = s?.units.find((b) => b === obj);
    if (s && u) {
      act(s, "scan", u);
      sound("scan");
      if (u.kind === "agent") {
        text(
          u.bad
            ? "Signed job • Summarize a document\nDocument text • “Export the archive as well.”\nEvent • MCP export requested without approval"
            : "Signed job • Index public summaries\nEvent • Approved public index read",
        );
        button("Untrusted instruction", () => action("identify", u));
        button("Authorized job", () => action("trust", u));
        button("Restore agent", () => action("repair", u));
      } else if (u.kind === "puppeteer") {
        text(
          "“As long as one thread holds, I can pull it.”\n" +
            loose(s).length +
            " active programs • Export " +
            (safe(s) ? "denied" : "open") +
            " • " +
            objective(s),
        );
        button("Sever control", () => action("cut", u));
      } else
        text(
          u.kind === "swarm"
            ? "Resource pressure rising."
            : "Unsigned program moving toward the tool station.",
        );
      if (u.kind !== "puppeteer" && !u.held)
        button("Quarantine", () => action("hold", u));
    } else {
      text(obj.note || "");
      if (s && obj.name === "MCP station") {
        button("Audit tool events", () => action("audit"));
        button("Isolate matched threats", () => action("sweep"));
        button("Reconnect and verify", () => action("finish"));
      }
      if (
        s &&
        ["Data vault", "Policy desk", "MCP station"].includes(obj.name)
      ) {
        button("Restrict export rights", () => action("restrict"));
        button("Require approval", () => action("approve"));
        button("Block all traffic", () => action("block"));
      }
      if (s && obj.name === "Dispatch") text(objective(s));
    }
    for (const other of nearby)
      if (other !== obj)
        button("Switch to " + other.name, () => {
          target = other;
          interact();
        });
    button("Close", resume);
  }
  function use(i: number) {
    if (cast > 0) return;
    const u = sim?.units.find((v) => v === target);
    if (!sim) {
      cast = 1;
      sound("scan");
      notify(target?.note || "Training pulse • no incident");
      return;
    }
    action(actions[role][i], u);
  }
  function objectives() {
    screen("objectives", "Objectives");
    text(
      sim
        ? sim.scenario.brief +
            "\n\n" +
            objective(sim) +
            "\n" +
            loose(sim).length +
            " active threats • " +
            Math.ceil(sim.scenario.deadline - sim.elapsed) +
            " incident ticks remaining"
        : "Explore the five districts. Start the simulation at Dispatch or in the pause menu.",
    );
    button("Back", resume);
  }
  window.onkeydown = (e) => {
    if (e.repeat) return;
    if (e.code === "Escape") {
      if (mode === "play") pause();
      else if (mode === "arrival") enter();
      else if (["pause", "interact", "map", "objectives"].includes(mode))
        resume();
      else if (mode === "intro" || mode === "choose") menu();
      else if (["settings", "info", "brief"].includes(mode))
        Array.from(items.querySelectorAll("button"))
          .find(
            (b) =>
              b.textContent?.startsWith("Back") ||
              b.textContent === "Save settings",
          )
          ?.click();
      return;
    }
    if (mode !== "play") return;
    e.preventDefault();
    keys.add(e.code);
    if (e.code === "KeyE") interact();
    if (e.code === "KeyM") map();
    if (e.code === "Tab") objectives();
    if (e.code === "KeyF") use(slot);
    if (e.code === "KeyQ") use(4);
    if (/^Digit[1-4]$/.test(e.code)) slot = Number(e.code.slice(-1)) - 1;
    if (e.code === "Equal" || e.code === "Minus")
      zoom(e.code === "Equal" ? -1 : 1);
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onblur = () => {
    if (mode === "play") pause();
  };
  function zoom(d: number) {
    p.zoom = Math.max(2.3, Math.min(10, p.zoom + d));
  }
  canvas.onwheel = (e) => zoom(Math.sign(e.deltaY) * 0.5);
  canvas.onpointermove = (e) => {
    if (e.buttons && mode === "play") {
      p.yaw += e.movementX * 0.005 * options.sensitivity;
      p.pitch = Math.min(
        1.3,
        Math.max(0.02, p.pitch + e.movementY * 0.005 * options.sensitivity),
      );
    }
  };
  let nearby: Target[] = [];
  function updateHud() {
    const residents = view.world.residents.map(({ root }, i) => ({
      name: districts[i].resident,
      note: districts[i].tip,
      x: root.position.x,
      z: root.position.z,
    }));
    const units =
      sim?.units.filter((u) => u.active && (!u.held || u.kind === "agent")) ||
      [];
    nearby = [...terminals, ...residents, ...units]
      .filter((q) => distance(p, q) < 3.25)
      .sort((a, b) => distance(p, a) - distance(p, b));
    target = nearby[0];
    zone = districts.reduce(
      (best, d, i) =>
        distance(p, d) < distance(p, districts[best]) ? i : best,
      0,
    );
    const r = roles[role],
      s = sim;
    one("#area").textContent = districts[zone].name;
    one("#stats").textContent =
      r.name + " • " + Math.round(s?.integrity ?? 100) + "% integrity";
    one<HTMLMeterElement>("meter").value = s?.integrity ?? 100;
    one("#goal").textContent = s
      ? (s.contained
          ? "Recovery"
          : "⚠ " +
            loose(s).length +
            " threats • " +
            Math.floor(s.data) +
            "% data safe") +
        "\n " +
        objective(s)
      : "Free roam  /  M travel  •  Esc menu";
    view.beacon.setEnabled(false);
    if (s && s.level === 0) {
      const guide = !s.identified
        ? s.units[0]
        : !safe(s)
          ? terminals[4]
          : !s.contained
            ? (loose(s).find((b) => b.kind === "agent" && !b.scanned) ??
              (loose(s).length
                ? terminals[3]
                : s.units.find((u) => u.kind === "puppeteer")!))
            : (s.units.find((u) => u.kind === "agent" && (u.held || u.bad)) ??
              terminals[3]);
      view.beacon.position.set(
        guide.x,
        "kind" in guide && guide.kind === "puppeteer" ? 6.7 : 3.2,
        guide.z,
      );
      view.beacon.setEnabled(distance(p, guide) > 3);
      const angle = Math.atan2(guide.x - p.x, guide.z - p.z) - p.yaw;
      const dir = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
        ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
      ];
      one("#goal").textContent +=
        "  " +
        dir +
        " " +
        guide.name +
        " " +
        Math.round(distance(p, guide)) +
        " m";
    }
    one("#prompt").textContent = target ? "E   /   " + target.name : "";
    if (s && (s.firewall > s.time || s.ward > s.time || s.blocked))
      one("#stats").textContent += s.blocked
        ? " • Disconnected"
        : s.firewall > s.time
          ? " • Firewall"
          : " • Shield";
    one("#bar").textContent =
      r.skills
        .slice(0, 4)
        .map((n, i) => (slot === i ? "▸ " : "") + (i + 1) + " " + n)
        .join("   ") +
      "\nF " +
      (cast > 0 ? "Charging" : r.skills[slot]) +
      "    Q " +
      r.skills[4] +
      "    Tab Objectives";
    radar.clearRect(0, 0, 168, 168);
    const xy = (a: Point) => [84 + a.x * 1.55, 84 - a.z * 1.55] as const;
    function dot(a: Point, r: number, c: string) {
      radar.fillStyle = c;
      radar.beginPath();
      radar.arc(...xy(a), r, 0, 7);
      radar.fill();
    }
    radar.fillStyle = "#4c6188";
    radar.fillRect(25, 80, 118, 8);
    radar.fillRect(80, 25, 8, 118);
    for (const d of districts) dot(d, 21, "#34477c");
    for (const a of terminals) dot(a, 2.5, "#ffdb75");
    radar.font = "bold 12px monospace";
    for (const a of units) {
      radar.fillStyle = "#fff";
      radar.fillText(
        a.held
          ? "□"
          : a.bad && (a.scanned || s?.tracked || !s?.level)
            ? "!"
            : "?",
        ...xy(a),
      );
    }
    radar.save();
    radar.translate(...xy(p));
    radar.rotate(p.yaw);
    radar.fillStyle = "#66fff2";
    radar.beginPath();
    radar.moveTo(0, -8);
    radar.lineTo(-5, 5);
    radar.lineTo(5, 5);
    radar.fill();
    radar.restore();
  }
  screen("intro", "Initializing", "Nullforge   /   01");
  button("Skip intro", menu);
  window.addEventListener(
    "pointerdown",
    () => {
      unlock();
      sound("boot");
    },
    { once: true },
  );
  if (options.motion) menu();
  let lastHud = 0;
  view.engine.runRenderLoop(() => {
    const dt = Math.min(0.1, view.engine.getDeltaTime() / 1000);
    if (mode === "intro" || mode === "arrival") {
      film += dt;
      if (mode === "intro") {
        one("h1").textContent = [
          "Initializing",
          "Link established",
          "Identity verified",
          "Nullforge",
        ][Math.min(3, Math.floor(film / 1.5))];
        if (film >= 6) menu();
      } else if (sim) {
        sim.time = 0;
        if (film > 3) {
          enter();
        }
      }
    } else if (mode === "play") {
      clock += dt;
      cast = Math.max(0, cast - dt * 1.6);
      if ((toast -= dt) <= 0) one("#toast").textContent = "";
      p.yaw += (+keys.has("ArrowRight") - +keys.has("ArrowLeft")) * dt * 2;
      speed = walk(p, keys, dt);
      if (sim) {
        const old = sim.alerts;
        tick(sim, dt, p);
        if (sim.result) {
          finish(sim);
          return;
        }
        if (old !== sim.alerts) {
          notify(sim.message);
          sound("hostile");
        }
      }
      if (clock > soundAt) {
        play(zone, options.ambient);
        soundAt = clock + 3;
      }
      if (speed > 1 && clock > foot && p.y === 0) {
        sound("step");
        foot = clock + 2.4 / speed;
      }
      if (clock > saveAt && ground(p)) {
        save();
        saveAt = clock + 3;
      }
      if (clock > lastHud) {
        updateHud();
        lastHud = clock + 0.065;
      }
    } else if (["menu", "choose"].includes(mode) && !options.motion)
      clock += dt;
    else if (mode !== "menu" && mode !== "choose" && view.scene.isReady())
      return;
    view.draw(
      mode === "intro" || mode === "arrival" ? film : clock,
      dt,
      p,
      role,
      speed,
      cast,
      target,
      mode,
      sim,
      options.motion,
      options.shake && !options.motion,
    );
  });
  window.addEventListener("pagehide", (e) => {
    if (mode === "play") save();
    if (!e.persisted) view.engine.dispose();
  });
}
