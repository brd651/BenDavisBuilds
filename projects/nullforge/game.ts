import { renderer } from "./render.ts";
import {
  at,
  districts,
  nearest,
  facilities,
  distance,
  roles,
  routes,
  inside,
  outside,
  rooftop,
  difficulties,
  type Point,
  type Place,
} from "./scenario.ts";
import { episodes, circuits } from "./episodes.ts";
import {
  apply,
  route,
  begin,
  decide,
  finish,
  policy,
  report,
  resolve,
  target,
  tick,
  threats,
  type State,
  type Unit,
} from "./simulation.ts";
import { spawn, walk, place, floor } from "./movement.ts";
import {
  options,
  book,
  reward,
  write,
  resumeData,
  rank,
  event,
  type Incident,
} from "./progress.ts";
import { play, score, unlock } from "./audio.ts";
import { drawMap } from "./map.ts";
import type { Pose } from "./cast.ts";
const one = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const canvas = one<HTMLCanvasElement>("#world"),
  panel = one("main"),
  hud = one("#hud"),
  items = one("#items"),
  radar = one<HTMLCanvasElement>("#radar");
export function start() {
  const view = renderer(canvas),
    keys = new Set<string>();
  let p = spawn(),
    role = 0,
    mode = "",
    previous = () => {},
    peace = false,
    sim: State | undefined,
    incident: Incident | undefined;
  let time = 0,
    film = 0,
    step = 0,
    nextNote = 0,
    nextSound = 0,
    nextFoot = 0,
    energy = 100,
    cool = 0,
    ward = 0,
    cast = 0,
    speed = 0,
    pose: Pose = "idle",
    slot = 0,
    notice = 0,
    saveAt = 0,
    nextEvent = 60,
    eventIndex = 0,
    lastHud = 0,
    win = false;
  let focus: Place | undefined,
    guide: Point | undefined,
    near: Place[] = [],
    trip: ((k: number) => void) | undefined,
    after = () => {},
    marker: Point | undefined;
  const zone = () => (p.room >= 0 ? facilities[p.room].zone : nearest(p));
  const sound = (id: Parameters<typeof play>[0]) => play(id, options.effects);
  const notify = (msg: string) => {
    one("#toast").textContent = msg;
    notice = 5;
  };
  const save = () => {
    if (!write("save", { p, role, sim, peace }))
      notify("Storage unavailable • progress stays in this tab");
  };
  function screen(
    id: string,
    title = "",
    tag = "Nullforge   /   Inside the System",
    back = () => {},
  ) {
    mode = id;
    previous = back;
    keys.clear();
    items.replaceChildren();
    panel.hidden = ["play", "photo"].includes(mode);
    hud.hidden = id !== "play";
    panel.dataset.mode = id;
    one("h1").textContent = title;
    one("#tag").textContent = tag;
    one("section").scrollTop = 0;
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
    const first = !items.querySelector("button:enabled");
    items.append(el);
    if (!disabled && first) el.focus({ preventScroll: true });
  }
  function link(label: string, url: string) {
    const el = document.createElement("a");
    el.href = url;
    el.textContent = label;
    items.append(el);
  }
  function resume() {
    screen("play");
    updateHud();
    save();
  }
  function fresh() {
    p = spawn();
    sim = undefined;
    incident = undefined;
    marker = undefined;
    energy = 100;
    ward = cast = cool = 0;
    speed = 0;
    slot = 0;
    nextEvent = time + 60;
    notice = 0;
    pose = "idle";
    focus = undefined;
  }
  function menu() {
    fresh();
    screen("menu", "Nullforge", "Inside the System  /  03  •  The Empty Seal");
    text("A city of working programs. Five incidents. One missing Guardian.");
    const saved = resumeData();
    button(
      "Continue",
      () => {
        if (saved) {
          p = saved.p;
          role = saved.role;
          sim = saved.sim;
          peace = saved.peace;
          resume();
        }
      },
      !saved,
    );
    button("New Game", () => choose(() => campaign()));
    button("Campaign", campaign);
    button("Simulations", () => list(menu));
    button("Choose character", () => choose(menu));
    button("Free roam", () => explore(false));
    button("Discovery tour", () => explore(true));
    button("Field journal", () => journal(menu));
    button("Settings", () => settings(menu));
    button("Controls", () => controls(menu));
    button("About", () => {
      screen("info", "About", "Alpha 0.3.0", menu);
      text(
        "An original fictional adventure inspired by the Nullforge lab. All events run in your browser with synthetic data. The Undercore and residents are fiction. Starting another run replaces the autosave. Your journal stays.",
      );
      link("Public Mission Control", "https://lab.bendavisbuilds.com/");
      link("Babylon.js license", "./license.txt");
      button("Back", menu);
    });
    link("Return to Projects", "/");
  }
  function explore(calm: boolean) {
    fresh();
    peace = calm;
    resume();
    notify(
      calm
        ? "Discovery tour • visit a gold doorway or speak to Quill. No incidents."
        : "M for routes • H for hoverboard • E to interact",
    );
  }
  function choose(next: () => void) {
    const r = roles[role];
    screen("choose", r.alias, r.name + " / " + rank(role), menu);
    text(r.bio + "\n“" + r.line + "”");
    text(r.skills.join("   /   "));
    roles.forEach((a, i) =>
      button(a.alias + " • " + a.name, () => {
        role = i;
        choose(next);
      }),
    );
    button("Demo field", () => {
      cast = 1;
      sound("field");
    });
    button("Confirm", next);
    button("Back", menu);
  }
  function campaign() {
    screen("campaign", "The Empty Seal", "Quill   /   Guardian dispatch", menu);
    text(
      "“We built the city to carry each other’s work. Someone is turning those connections against us. Our last courier disappeared below the rails. Take their badge. Follow the seal.”",
    );
    episodes.forEach((e, i) =>
      button(
        (book.campaign > i ? "✓ " : "") + (i + 1) + "  " + e.title,
        () => brief(i, true, campaign),
        i > book.campaign,
      ),
    );
    if (book.campaign >= 5)
      text(
        "A sixth empty carriage just left the Undercore. Nobody ordered it.",
      );
    button("Back", menu);
  }
  function list(back: () => void) {
    screen(
      "list",
      "Simulations",
      "Independent training   /   all episodes",
      back,
    );
    episodes.forEach((e, i) =>
      button(e.title, () => brief(i, false, () => list(back))),
    );
    button("Back", back);
  }
  function brief(id: number, campaignMode: boolean, back: () => void) {
    const e = episodes[id];
    screen(
      "brief",
      e.title,
      "Episode 0" + (id + 1) + "   /   " + districts[e.zone].name,
      back,
    );
    text(e.opening);
    text(
      "Use M to plan a route. H mounts your board. Follow the gold marker and use E near each destination. Tab shows the case file.",
    );
    difficulties.forEach((d, i) =>
      button((options.level === i ? "✓ " : "") + d, () => {
        options.level = i;
        brief(id, campaignMode, back);
      }),
    );
    text(
      [
        "Full guidance and slower escalation",
        "Standard pressure and a compass",
        "Faster escalation without a beacon",
      ][options.level],
    );
    button("Start simulation", () => {
      fresh();
      peace = false;
      sim = begin(id, options.level, campaignMode);
      write("settings", options);
      film = 0;
      sound("alert");
      place(p, at(e.zone, 0, -17));
      screen(
        "arrival",
        e.villain,
        "Emergency  /  " + districts[e.zone].code,
        arrive,
      );
      text(e.taunt);
      button("Skip arrival", arrive);
      if (options.motion) arrive();
    });
    button("Back", back);
  }
  function arrive() {
    sound("enclosure");
    film = 0;
    sound("field");
    resume();
    notify(
      "Quill • Start inside " +
        facilities[episodes[sim!.id].rooms[0]].name +
        ".",
    );
  }
  function controls(back: () => void) {
    screen("info", "Controls", "Guardian handbook", back);
    text(
      "W A S D   Move     Shift   Sprint     Space   Jump or brake\nH   Mount board     C   Dodge     R   Recenter\nDrag or arrows   Look     Wheel or + / −   Zoom\nE   Interact or choose nearby targets\n1–4   Select ability     F   Cast     Q   Specialty\nM   Map and transfers     J   Journal\nTab   Case file     Esc   Pause or close\nP   Photo mode     Enter   Capture in photo mode",
    );
    text(
      "Skills spend charge. Scan a suspect before containment. Quarantine breaks a connection. Only repair after the villain loses control.",
    );
    button("Back", back);
  }
  function settings(back: () => void) {
    screen("settings", "Settings", "Local preferences", back);
    for (const [key, title, min, max] of [
      ["sensitivity", "Look speed", 0.2, 2],
      ["fov", "Field of view", 0.7, 1.35],
      ["resolution", "Render scale", 0.45, 1],
      ["effects", "Effects", 0, 1],
      ["music", "Music", 0, 1],
      ["ambient", "Ambience", 0, 1],
      ["motion", "Reduce motion", 0, 0],
      ["shake", "Camera shake", 0, 0],
      ["adaptive", "Adaptive resolution", 0, 0],
      ["shadow", "Contact shadow", 0, 0],
      ["events", "Ambient incidents", 0, 0],
    ] as const) {
      const label = document.createElement("label"),
        input = document.createElement("input");
      label.textContent = title;
      label.append(input);
      items.append(label);
      const value = options[key];
      if (typeof value === "boolean") {
        input.type = "checkbox";
        input.checked = value;
        input.onchange = () => {
          Object.assign(options, { [key]: input.checked });
          if (!options.events) incident = undefined;
        };
      } else {
        input.type = "range";
        input.min = String(min);
        input.max = String(max);
        input.step = ".05";
        input.value = String(value);
        input.oninput = () => {
          Object.assign(options, { [key]: input.valueAsNumber });
          view.scale(options.resolution);
        };
      }
    }
    button("Save settings", () => {
      write("settings", options);
      back();
    });
  }
  function journal(back: () => void) {
    screen(
      "journal",
      "Field journal",
      roles[role].alias + " / " + rank(role) + " • " + book.xp[role] + " XP",
      back,
    );
    text(
      book.seen.length +
        "/9 districts linked   •   " +
        book.helped +
        " calls resolved\n" +
        (book.xp[role] >= 150
          ? "Wide field unlocked • charge recovery improved"
          : "150 XP unlocks wide containment and faster recharge."),
    );
    text(
      episodes
        .map((e, i) => e.villain + "  " + (book.ratings[i] || "—"))
        .join("  •  "),
    );
    button("Back", back);
    text(
      book.items.join("\n\n") ||
        "Look for gold shards behind the lifts. Visit an upper gallery for additional records.",
    );
  }
  function pause() {
    screen("pause", "Paused", districts[zone()].name, resume);
    save();
    button("Resume", resume);
    button("Controls", () => controls(pause));
    button("Settings", () => settings(pause));
    button("Map", map);
    button("Journal", () => journal(pause));
    button("Photo mode", photo);
    button("Respawn", () => {
      place(p, at(zone(), 0, -17));
      resume();
    });
    if (sim)
      button("Abandon mission", () => {
        sim!.result = "Abandoned";
        end(sim!);
      });
    else button("Simulations", () => list(pause));
    button("Save and exit", menu);
  }
  function photo() {
    screen("photo");
    keys.clear();
  }
  function tripTo(
    title: string,
    point: Point,
    room = -1,
    upper = false,
    rail = false,
  ) {
    const from = { ...p },
      dest = floor(point, room, upper);
    film = 0;
    focus = undefined;
    sound("field");
    after = () => {
      place(p, point, room, upper);
      trip = undefined;
      resume();
      notify(title);
    };
    trip = (k) => {
      p.x = from.x + (point.x - from.x) * k;
      p.z = from.z + (point.z - from.z) * k;
      p.y =
        from.y + (dest - from.y) * k + Math.sin(k * Math.PI) * (rail ? 10 : 0);
      p.board = rail;
      if (rail) p.heading = Math.atan2(point.x - from.x, point.z - from.z);
    };
    screen(
      "travel",
      title,
      rail ? "Network express" : "Transfer in progress",
      after,
    );
    button("Skip transfer", after);
    if (options.motion || room !== p.room) after();
  }
  function train() {
    const z = zone();
    screen("station", "Skyrail", districts[z].feature, resume);
    text("Ride to a neighboring district to register its transfer link.");
    for (const r of routes)
      if (r.i === z || r.j === z) {
        const i = r.i === z ? r.j : r.i;
        button(districts[i].name, () =>
          tripTo(districts[i].name, at(i, 7, -4), -1, false, true),
        );
      }
    button("Close", resume);
  }
  function map() {
    screen(
      "map",
      "Network atlas",
      "Gold doors  •  ★ incidents  •  LINK transfers",
      resume,
    );
    const m = document.createElement("canvas");
    m.width = m.height = 540;
    m.setAttribute("aria-label", "Districts and transfer links");
    items.append(m);
    drawMap(
      m,
      p,
      sim ? episodes[sim.id].zone : (incident?.zone ?? -1),
      guide,
      true,
    );
    text(
      "Select a linked destination to transfer. Select a locked one to track it. Skyrail opens new links.",
    );
    districts.forEach((d, i) =>
      button((book.seen.includes(i) ? "↗ " : "◇ ") + d.name, () => {
        if (book.seen.includes(i))
          tripTo(d.name, at(i, 0, -16), -1, false, p.room < 0);
        else {
          marker = at(i);
          resume();
          notify(
            "Tracking " + d.name + " • Follow the avenue or ride Skyrail.",
          );
        }
      }),
    );
    button("Clear marker", () => {
      marker = undefined;
      resume();
    });
    button("Close", resume);
  }
  function objective() {
    screen(
      "case",
      "Case file",
      sim ? episodes[sim.id].title : "City guide",
      resume,
    );
    if (sim) {
      const s = sim,
        e = episodes[s.id];
      text(
        e.opening +
          "\n\n" +
          target(s).task +
          "\n" +
          e.rooms
            .map(
              (r, i) =>
                (i < s.steps ? "✓ " : "") +
                facilities[r].name +
                " / " +
                districts[facilities[r].zone].code,
            )
            .join("\n"),
      );
      text(
        "Evidence " +
          Math.min(3, s.steps) +
          "/3  •  Infrastructure " +
          Math.round(100 - s.damage) +
          "%  •  Availability " +
          Math.round(100 - s.loss) +
          "%  •  Data " +
          Math.round(100 - s.leak) +
          "%",
      );
      text(
        "Interview each witness, then inspect their equipment across the divided chamber. Exit to the street before traveling. Scan and isolate hostile programs at the affected district. Restore them once the villain is contained.",
      );
    } else
      text(
        districts[zone()].tip +
          "\n" +
          (incident
            ? "Help requested • " + incident.name
            : "Speak to a resident or inspect the main facility."),
      );
    button("Close", resume);
  }
  function end(s: State) {
    const e = episodes[s.id],
      { score: points, metrics } = report(s);
    win = s.verified;
    cast = 0;
    place(p, at(e.zone, 0, -16));
    if (win) {
      book.ratings[s.id] = Math.max(book.ratings[s.id] || 0, points);
      book.best = Math.max(book.best, points);
      if (s.campaign) book.campaign = Math.max(book.campaign, s.id + 1);
      reward(role, points + 25, e.clue);
    }
    sound(win ? "success" : "failure");
    screen("report", s.result, "After action  /  " + points + " points", menu);
    text(
      (win ? e.exit + "\n" + e.clue : e.taunt) +
        "\n" +
        Object.entries(metrics)
          .map(([k, v]) => k + " " + Math.round(v) + "%")
          .join("  •  "),
    );
    text(
      "Containment " +
        (s.cut ? Math.round(s.cut) + " s" : "unresolved") +
        "  •  " +
        s.errors.length +
        " incorrect decisions\n" +
        [...new Set(s.errors)].join("\n"),
    );
    text(
      (s.policy < 0
        ? "The original path stayed open. "
        : e.controls[s.policy] +
          (s.policy === 2
            ? " interrupted healthy services. "
            : " limited further damage. ")) + e.lesson,
    );
    sim = undefined;
    save();
    if (win && s.campaign && s.id < 4)
      button("Next episode", () => brief(s.id + 1, true, campaign));
    button("Free roam", () => {
      nextEvent = time + 60;
      resume();
    });
    button("Replay", () => brief(s.id, s.campaign, menu));
    button("Main menu", menu);
    link("Visit the public lab", "https://lab.bendavisbuilds.com/");
  }
  function response(msg: string, fx: Pose = "cast") {
    pose = fx;
    cast = 1;
    notify(msg);
    sound(fx === "scan" ? "scan" : "field");
    resume();
  }
  function collect(item: string, amount = 30) {
    const added = reward(role, amount, item);
    response((added ? "+" + amount + " XP • " : "") + item, "heal");
  }
  function interact(obj = focus) {
    if (!obj) {
      notify("Approach a resident, signal or doorway.");
      return;
    }
    focus = obj;
    const s = sim,
      z = zone(),
      d = districts[z],
      f = facilities[p.room],
      e = s ? episodes[s.id] : undefined;
    screen("talk", obj.name, d.code + " / Local channel", resume);
    const problem = (i: number) => {
      const q = e!.checks[i];
      text(q[0]);
      for (const n of [0, 1])
        button(q[n + 1] as string, () => {
          decide(s!, n);
          response(s!.message, "scan");
        });
    };
    switch (obj.id) {
      case "door":
        text(obj.name + " • " + facilities[obj.index].consoleName);
        button("Enter facility", () =>
          tripTo(obj.name, { x: 0, z: -11 }, obj.index),
        );
        break;
      case "exit":
        button("Return to street", () =>
          tripTo(d.name, { x: f.x, z: f.z - 2 }),
        );
        break;
      case "lift":
        button(p.upper ? "Descend" : "Ascend", () =>
          tripTo(
            p.upper ? "Ground floor" : "Observation deck",
            obj,
            p.room,
            !p.upper,
          ),
        );
        break;
      case "train":
        return train();
      case "shard":
        text(d.artifact);
        button("Archive", () => collect(d.artifact));
        break;
      case "cache": {
        const lore =
          (p.room < 0 ? d.feature : f.name) +
          " • " +
          (p.upper
            ? d.tip
            : "The seal has no issuer. Someone erased the name, but kept the key.");
        text(lore);
        button("Record clue", () => collect(lore));
        break;
      }
      case "mentor":
      case "citizen":
        const routeLines = [
          "I carry cleared requests between the exchange and " +
            d.resident +
            ". Check the route before you clear the cargo.",
          "I take the night train home. Shut down a whole line to stop one courier and my shift sleeps here.",
          "Quill says the broken conduit below still carries a signal. I think someone is sending us a warning.",
        ];
        text(obj.id === "citizen" ? routeLines[obj.index - 1] : d.tip);
        text(roles[role].alias + " • " + roles[role].line);
        if (!s && z === 0) button("Training", () => list(resume));
        button("Track facility", () => {
          marker = facilities[z];
          resume();
        });
        button("Log introduction", () =>
          collect(obj.name + " • " + d.job + " at " + d.feature, 10),
        );
        break;
      case "witness":
        text(f.lesson);
        if (s && e && e.rooms[s.steps] === p.room) {
          text(
            "“" +
              e.checks[s.steps][0] +
              " The record is on the other side of the gate.”",
          );
          button("Take statement", () => {
            s.interview = true;
            response("Cross the gate to " + f.consoleName, "scan");
          });
        } else
          button("Log interview", () =>
            collect(f.person + " • " + f.lesson, 15),
          );
        break;
      case "machine":
        if (s && e && e.rooms[s.steps] === p.room) {
          if (s.interview) problem(s.steps);
          else text("Speak with " + f.person + " before examining the record.");
        } else {
          text(f.practice);
          f.choices.forEach((a, i) =>
            button(a, () =>
              i === f.correct
                ? collect(f.consoleName + " • " + f.lesson, 35)
                : response("Try again. " + f.lesson),
            ),
          );
        }
        break;
      case "relay":
        if (s && e && e.zone === z) {
          if (s.cut)
            button("Verify restoration", () => {
              finish(s);
              if (s.result) end(s);
              else response(target(s).task);
            });
          else if (s.steps >= 3 && !s.routed) {
            const circuit = circuits[s.id];
            text(circuit.instruction + "\nSelect the paths to keep open.");
            circuit.nodes.forEach((label, i) =>
              button((s.mask & (1 << i) ? "ON • " : "OFF • ") + label, () => {
                s.mask ^= 1 << i;
                interact(obj);
              }),
            );
            button("Test routes", () => {
              route(s);
              if (s.routed) interact(obj);
              else response(s.message);
            });
          } else if (s.steps >= 3) {
            text("Choose a response. Broad isolation interrupts every job.");
            e.controls.forEach((n, i) =>
              button(n, () => {
                policy(s, i);
                response(s.message);
              }),
            );
          } else text(target(s).task);
        } else text(d.tip);
        if (!s && z === 0) button("Select simulation", () => list(resume));
        break;
      case "event":
        if (incident) {
          const task = facilities[z];
          text(task.practice);
          task.choices.forEach((a, i) =>
            button(a, () => {
              if (i === task.correct) {
                book.helped++;
                reward(role, 30);
                incident = undefined;
                nextEvent = time + 120;
                response("Local service restored • +30 XP", "heal");
              } else {
                incident!.remaining = Math.max(5, incident!.remaining - 15);
                response("The fault spread. " + task.lesson);
              }
            }),
          );
        }
        break;
      case "enemy":
        if (!s || !e) break;
        const u = s.units[obj.index];
        if (u.kind === "boss") {
          text(e.taunt);
          if (threats(s).length || s.policy < 0) text(target(s).task);
          else if (!s.final) problem(3);
          else
            button("Sever control", () => {
              resolve(s);
              response(s.message);
            });
        } else {
          text(
            u.held
              ? "Isolated"
              : !u.revealed
                ? "Unverified signature"
                : u.infected
                  ? "Unauthorized " + e.effect
                  : "Verified worker",
          );
          for (const [a, n] of [
            ["scan", "Scan signature"],
            ["hold", "Quarantine"],
            ["repair", "Restore"],
          ] as const)
            button(n, () => {
              apply(s, u, a);
              response(
                s.message,
                a === "repair" ? "heal" : a === "scan" ? "scan" : "cast",
              );
            });
        }
        break;
    }
    for (const alt of near)
      if (alt !== obj) button("Switch to " + alt.name, () => interact(alt));
    button("Close", resume);
  }
  function ability(i: number) {
    const cost = i === 4 ? 30 : i === 1 && role === 2 ? 28 : 16;
    if (cool > 0 || energy < cost) {
      notify("Recharging");
      return;
    }
    energy -= cost;
    cast = 1;
    cool = 0.72;
    pose = i === 0 ? "scan" : i === 3 ? "heal" : "cast";
    sound(i === 0 ? "scan" : i === 2 ? "hold" : "field");
    const r = roles[role],
      s = sim;
    notify(r.skills[i]);
    if (i === 1) {
      ward = role === 0 ? 9 : 5;
      if (s) s.segmented = Math.max(s.segmented, s.elapsed + ward);
      return;
    }
    if (!s || p.room >= 0 || p.upper) return;
    const range = [6, 9, 6, 5][role] + (book.xp[role] >= 150 ? 3 : 0);
    const candidates = s.units
      .filter((u) => u.kind !== "boss" && distance(p, u) < range)
      .sort((a, b) => distance(p, a) - distance(p, b));
    if (i === 4) {
      if (role === 0) {
        s.segmented = s.elapsed + 24;
        ward = 6;
      }
      if (role === 1) for (const u of candidates) apply(s, u, "scan");
      if (role === 2) {
        s.integrity = Math.min(100, s.integrity + 32);
        if (s.cut) for (const u of candidates) apply(s, u, "repair");
      }
      if (role === 3) for (const u of candidates) u.freeze = s.elapsed + 18;
      return;
    }
    if (!candidates.length) {
      notify("No program in range.");
      return;
    }
    const selected = candidates.includes(focus as Unit)
      ? (focus as Unit)
      : candidates[0];
    const affected =
      i === 0
        ? candidates
        : i === 2 && book.xp[role] >= 150
          ? candidates.filter((u) => u.infected)
          : [selected];
    for (const u of affected)
      apply(s, u, i === 0 ? "scan" : i === 2 ? "hold" : "repair");
    focus = selected;
    notify(s.message);
  }
  function updateHud() {
    const z = zone(),
      d = districts[z],
      s = sim,
      e = s ? episodes[s.id] : undefined,
      r = roles[role],
      f = facilities[p.room];
    const targets: Place[] = [
      ...(p.upper
        ? rooftop(p.room, z)
        : p.room >= 0
          ? inside(p.room)
          : outside),
    ];
    if (!p.upper) {
      targets.push(...view.world.civilians);
      if (p.room < 0 && s)
        targets.push(
          ...s.units.filter((u) => !u.clean && !(s.cut && u.kind === "boss")),
        );
      if (p.room < 0 && incident)
        targets.push({
          ...incident.point,
          id: "event",
          name: incident.name,
          index: 0,
        });
    }
    near = targets
      .filter((q) => distance(p, q) < 3.5)
      .sort((a, b) => distance(p, a) - distance(p, b));
    focus = near[0];
    if (marker && distance(p, marker) < 3 && p.room < 0) marker = undefined;
    guide = marker ?? incident?.point;
    let task = peace
      ? "Discovery tour"
      : incident
        ? incident.name + " • " + Math.ceil(incident.remaining) + " s"
        : "Free roam";
    if (s && e) {
      const goal = target(s);
      guide = goal.point;
      task = goal.task;
      if (p.room < 0 && goal.room >= 0 && facilities[goal.room].zone !== z)
        task +=
          " / " + districts[facilities[goal.room].zone].code + " via Skyrail";
      if (p.room >= 0)
        guide = inside(p.room).find(
          (a) =>
            a.id ===
            (p.room === goal.room
              ? s.interview
                ? "machine"
                : "witness"
              : "exit"),
        );
    } else if (p.room >= 0)
      guide = inside(p.room).find((a) => a.id === "machine");
    if (p.upper) guide = rooftop(p.room, z)[0];
    if (s && p.room >= 0 && !p.upper && target(s).room !== p.room)
      task = "Exit to street • " + task;
    if (guide && s?.level !== 2) {
      const angle = Math.atan2(guide.x - p.x, guide.z - p.z) - p.yaw;
      task +=
        "  " +
        ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
          ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
        ] +
        " " +
        Math.round(distance(p, guide)) +
        " m";
    }
    one("#area").textContent =
      (f?.name ?? d.name) + (p.upper ? " • Upper" : "");
    one("#stats").textContent =
      r.alias +
      "  /  " +
      rank(role) +
      "  •  " +
      Math.ceil(s?.integrity ?? 100) +
      "% HP";
    one("#charge").textContent =
      Math.floor(energy) + " charge" + (ward > 0 ? "  ◇ Shield" : "");
    one("#goal").textContent =
      (s && e
        ? (s.cut
            ? "Recovery"
            : e.villain + "  /  " + threats(s).length + " threats") + "\n"
        : "") + task;
    one("#prompt").textContent = focus ? "E  /  " + focus.name : "";
    one("#bar").textContent =
      r.skills
        .map(
          (n, i) =>
            (slot === i ? "▸ " : "") + (i === 4 ? "Q" : i + 1) + " " + n,
        )
        .join("   ") +
      "\nF  " +
      (cool > 0 ? "Charging" : r.skills[slot]) +
      "     H Board     M Map     Tab Case     Esc Menu";
    drawMap(radar, p, e?.zone ?? incident?.zone ?? -1, guide);
  }
  function zoom(a: number) {
    p.zoom = Math.max(
      mode === "photo" ? 0.68 : 2.5,
      Math.min(mode === "photo" ? 25 : 11, p.zoom + a),
    );
  }
  window.onkeydown = (e) => {
    if (e.repeat) return;
    if (e.code === "Escape") {
      if (mode === "play") pause();
      else if (mode === "photo") {
        p.zoom = Math.max(2.5, Math.min(11, p.zoom));
        resume();
      } else previous();
      return;
    }
    if (mode === "photo" && e.code === "Enter") {
      view.scene.render();
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = "Nullforge.png";
      link.click();
      return;
    }
    if (mode !== "play" && mode !== "photo") return;
    e.preventDefault();
    keys.add(e.code);
    if (e.code === "Minus" || e.code === "Equal")
      zoom(e.code === "Minus" ? 1 : -1);
    if (e.code === "KeyR") p.yaw = p.heading;
    if (mode === "photo") return;
    if (e.code === "KeyH" && p.room < 0 && !p.upper) {
      p.board = !p.board;
      sound("boot");
    }
    if (e.code === "KeyC" && energy >= 18) {
      energy -= 18;
      p.dash = 0.24;
      ward = 0.52;
      if (sim) sim.segmented = Math.max(sim.segmented, sim.elapsed + 0.52);
    }
    if (e.code === "KeyE") interact();
    if (e.code === "KeyM") map();
    if (e.code === "KeyJ") journal(resume);
    if (e.code === "KeyP") photo();
    if (e.code === "Tab") objective();
    if (e.code === "KeyF") ability(slot);
    if (e.code === "KeyQ") ability(4);
    if (/^Digit[1-4]$/.test(e.code)) slot = Number(e.code.slice(-1)) - 1;
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onblur = () => {
    if (mode === "play") pause();
  };
  canvas.onwheel = (e) => zoom(Math.sign(e.deltaY) * 0.5);
  canvas.onpointermove = (e) => {
    if (e.buttons && (mode === "play" || mode === "photo")) {
      p.yaw += e.movementX * 0.005 * options.sensitivity;
      p.pitch = Math.min(
        1.45,
        Math.max(-0.19, p.pitch + e.movementY * 0.005 * options.sensitivity),
      );
    }
  };
  screen("intro", "Signal acquired", "Inside the System   /   02", menu);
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
  let frozen = 0;
  function update(dt: number) {
    time += dt;
    cast = Math.max(0, cast - dt * 1.6);
    cool -= dt;
    ward -= dt;
    if ((notice -= dt) <= 0) one("#toast").textContent = "";
    energy = Math.min(
      100,
      energy + dt * ((role === 3 ? 12 : 8) + (book.xp[role] >= 150 ? 3 : 0)),
    );
    speed = walk(p, keys, dt, role === 0);
    if (sim) {
      const s = sim,
        old = s.alert,
        health = s.integrity;
      if (tick(s, dt, p, p.room < 0 && !p.upper) === "respawn") {
        place(p, at(zone(), 0, -17));
      }
      if (s.result) {
        end(s);
        return;
      }
      if (old !== s.alert) {
        notify(s.message);
        sound("hostile");
      }
      if (s.integrity < health && cast <= 0) pose = "hurt";
      else if (cast <= 0) pose = "idle";
    } else if (!peace && options.events) {
      if (!incident && time > nextEvent && p.room < 0) {
        incident = event(zone(), eventIndex++);
        notify(
          "Dispatch • " + incident.name + " nearby. Intervention optional.",
        );
        sound("alert");
      }
      if (incident && (incident.remaining -= dt) <= 0) {
        incident = undefined;
        nextEvent = time + 135;
        notify("Local crew isolated the fault. Service briefly interrupted.");
      }
    }
    const z = zone();
    if (
      !book.seen.includes(z) &&
      distance(p, districts[z]) < 23 &&
      p.room < 0
    ) {
      book.seen.push(z);
      reward(role, 35);
      notify(districts[z].name + " linked • +35 XP");
      if (book.seen.length === 9)
        reward(role, 100, "Achievement • Nine lines, one city");
    }
    if (
      z === 8 &&
      p.room < 0 &&
      !peace &&
      !p.board &&
      ward <= 0 &&
      Array.from({ length: 7 }, (_, i) =>
        at(8, Math.sin(i) * 7, -18 + i * 4),
      ).some((q) => distance(p, q) < 1.12)
    ) {
      ward = 1.6;
      energy = Math.max(0, energy - 20);
      notify("Damaged conduit • charge lost");
      sound("hostile");
    }
    if (time > nextSound) {
      play(z, options.ambient);
      nextSound = time + 2.8;
    }
    if (speed > 1 && time > nextFoot) {
      sound(p.board ? "packet" : "step");
      nextFoot = time + (p.board ? 1.2 : 2.4 / speed);
    }
    if (time > saveAt) {
      save();
      saveAt = time + 4;
    }
    if (time > lastHud) {
      updateHud();
      lastHud = time + 0.07;
    }
  }
  let musicTime = 0;
  view.engine.runRenderLoop(() => {
    const dt = Math.min(0.09, view.engine.getDeltaTime() / 1000),
      moving = [
        "play",
        "photo",
        "menu",
        "choose",
        "intro",
        "arrival",
        "report",
        "travel",
        "talk",
      ].includes(mode);
    if (moving && mode !== "photo") {
      musicTime += dt;
      if (musicTime > nextNote) {
        score(
          step++,
          zone(),
          mode,
          sim && !sim.cut ? sim.id : -1,
          options.music,
        );
        nextNote = musicTime + (sim && !sim.cut ? 0.22 : 0.42);
      }
    }
    if (mode === "play" || mode === "photo") {
      p.yaw += (+keys.has("ArrowRight") - +keys.has("ArrowLeft")) * dt * 2;
      p.pitch = Math.max(
        -0.19,
        Math.min(
          1.4,
          p.pitch + (+keys.has("ArrowDown") - +keys.has("ArrowUp")) * dt,
        ),
      );
    }
    if (mode === "play") update(dt);
    else if (mode === "travel") {
      film += dt;
      const a = Math.min(1, film / 2.75);
      trip?.(a * a * (3 - 2 * a));
      if (a === 1) after();
    } else if (mode === "intro" || mode === "arrival") {
      film += dt;
      if (mode === "intro") {
        one("h1").textContent = [
          "Signal acquired",
          "Entering the Core",
          "Nullforge",
        ][Math.min(2, Math.floor(film / 2.5))];
        if (film > 7) menu();
      } else if (film > 5.65) arrive();
    } else if (moving && mode !== "photo") {
      if (!options.motion) time += dt;
      cast = Math.max(0, cast - dt * 0.65);
    } else if (!moving && (frozen += dt) < 0.34) return;
    frozen = 0;
    const action: Pose =
      mode === "report"
        ? win
          ? "win"
          : "loss"
        : mode === "talk"
          ? "talk"
          : p.land > 0
            ? "land"
            : p.y > floor(p, p.room, p.upper) + 0.08
              ? "jump"
              : cast > 0 || pose === "hurt"
                ? pose
                : "idle";
    view.draw(
      time,
      mode === "photo" ? 0 : dt,
      p,
      role,
      mode === "play" ? speed : 0,
      action,
      cast,
      focus,
      sim && sim.level > 0 ? undefined : guide,
      mode,
      film,
      sim,
      incident,
      ward > 0,
    );
  });
  window.addEventListener("pagehide", (e) => {
    if (mode === "play") save();
    if (!e.persisted) view.engine.dispose();
  });
}
