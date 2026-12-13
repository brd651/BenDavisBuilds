import { bankNames, type Effect, type Mode } from "./model.ts";
import {
  create,
  step,
  entries,
  act,
  roles,
  seek,
  demo,
  phases,
} from "./simulation.ts";
import { Sound, caption, notes } from "./audio.ts";
import { opts, save, bindings, settings, bind, change } from "./preferences.ts";
import {
  effects,
  button,
  crew,
  guide,
  chapters,
  consolePane,
  filePane,
  files,
  demos,
  sections,
  time,
  after,
} from "./panels.ts";

const el = (id: string) => document.getElementById(id)!;
const stage = el("stage") as HTMLCanvasElement,
  panel = el("terminal"),
  menu = el("menu"),
  deck = el("deck");
const home = document.querySelector<HTMLButtonElement>('[data-action="home"]')!;

const sound = new Sound();
type View = ReturnType<typeof import("./renderer.ts").renderer>;
let view: View | undefined;
let s = create("explore"),
  startRole = 0,
  active = false,
  paused = false,
  disabled = false,
  ended = false;
let speed = 1,
  d = 0,
  path = "",
  query = "",
  open = "",
  rebinding = "",
  feedback = "",
  notice = 0,
  deckKey = "";
let last = performance.now(),
  clock = 0,
  accum = 0,
  dirty = true,
  loaded = false;
let origin: HTMLElement | null = null;
const holding = () =>
  paused ||
  disabled ||
  document.hidden ||
  ["settings", "help", "chapters", "roles"].includes(open) ||
  !!s.outcome;
const display = (id: string, str: string) => {
  const node = el(id);
  if (node && node.textContent !== str) node.textContent = str;
};
function toast(message: string) {
  display("toast", message);
  clearTimeout(notice);
  notice = window.setTimeout(() => display("toast", ""), 3600);
}
function selectMode(i: number) {
  document
    .querySelectorAll("[data-mode]")
    .forEach((node, j) => node.classList.toggle("active", i === j));
  display(
    "tease",
    [
      "Watch the incident unfold in real time.   06:00",
      "Follow the evidence and complete the relay.",
      "Take the operator’s seat. Protect the machine.",
      "Walk the floor and trigger individual events.",
    ][i],
  );
}
selectMode(0);
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b, i) => {
  b.onpointerenter = b.onfocus = () => selectMode(i);
});
function skip() {
  el("boot").hidden = true;
}
window.setTimeout(skip, opts.reduced ? 0 : 2050);
function show(name = "", focus = true) {
  dirty = true;
  if (!open && name) origin = document.activeElement as HTMLElement;
  menu.inert = !!name;
  open = name;
  rebinding = "";
  panel.hidden = !name;
  view?.director.keys.clear();
  if (!name) {
    panel.replaceChildren();
    if (origin?.isConnected) origin.focus({ preventScroll: true });
    origin = null;
    return;
  }
  const [title, body] = (
    {
      roles: () => ["Choose a relay operator", crew()],
      settings: () => ["System preferences", settings()],
      help: () => ["Controls / field notes", guide()],
      chapters: () => ["Incident index", chapters()],
      directory: () => ["File index", filePane(s, d, path)],
      shell: () => ["System Command Shell", consolePane(s, d)],
      demos: () => ["Test signal", sections(d, s) + demos()],
      equipment: () => [
        "Service station",
        `<p>Air return and power distribution for the column bank. The louvres pull hot air out below the displays. The lamps repeat the local controller’s state.</p>${button("shell", "Read operator log")}`,
      ],
      end: () => ["Shift report", after(s)],
    } as Record<string, () => string[]>
  )[name]();
  panel.innerHTML = `<h2>${title}<button data-action="close" aria-label="Close panel">×</button></h2><article>${body}</article>`;
  if (
    ["directory", "shell"].includes(name) &&
    ["defend", "hack"].includes(s.mode)
  ) {
    const summary = document.createElement("small");
    summary.id = "brief";
    panel.querySelector("article")!.prepend(summary);
  }
  panel.scrollTop = 0;
  if (name === "directory") {
    (el("query") as HTMLInputElement).value = query;
    el("files").innerHTML = files(d, query, path);
  }
  display("feedback", feedback);
  if (focus) panel.querySelector("button")?.focus({ preventScroll: true });
  indicators();
}
function begin(mode: Mode, role = 0) {
  show();
  s = create(mode, role);
  startRole = role;
  active = true;
  ended = false;
  dirty = true;
  paused = false;
  accum = clock = 0;
  speed = 1;
  d = mode === "hack" ? 11 : mode === "defend" ? 6 : 0;
  path = query = feedback = "";
  menu.hidden = true;
  home.hidden = false;
  el("play").hidden = false;
  view?.director.travel(
    mode === "explore" ? -1 : mode === "defend" ? 15 : 16,
    opts,
    true,
  );
  if (view) view.director.free = mode !== "incident";
  deckKey = "";
  refresh();
  if (mode === "defend") show("shell");
  if (mode === "hack") show("directory");
  last = performance.now();
}
function back() {
  show();
  active = false;
  paused = false;
  menu.hidden = false;
  home.hidden = true;
  el("play").hidden = true;
  s = create("explore");
  sound.update(s, opts, true, 1);
  document.body.classList.remove("wide");
  dirty = true;
  clock = 0;
  selectMode(0);
}
function travel(id: number) {
  view?.director.travel(id, opts);
  dirty = true;
  show();
}
function controls() {
  const movie = s.mode === "incident",
    sandbox = s.mode === "explore";
  const free = view?.director.free ?? true;
  const key = [s.mode, paused, free, speed].join();
  if (key === deckKey) return;
  deckKey = key;
  const prior = deck.contains(document.activeElement)
    ? (document.activeElement as HTMLElement).dataset.action
    : "";
  deck.innerHTML =
    button("pause", paused ? "▶ Play" : "Ⅱ Pause") +
    (movie
      ? button("chapters", "Chapters") +
        button("camera", free ? "Director" : "Free camera")
      : "") +
    (!movie && !sandbox ? button("advance", "+30 s") : "") +
    (!sandbox
      ? `<select aria-label="Playback speed" id="speed">${[0.5, 1, 2, 4].map((n) => `<option ${speed === n ? "selected" : ""} value="${n}">${n}×</option>`).join("")}</select>`
      : "") +
    (sandbox ? button("demos", "Events") : "") +
    button("directory", "Files") +
    button("shell", "Shell") +
    (!movie ? button("monitor", "Wall") + button("world", "Aisle") : "") +
    button("restart", sandbox ? "Reset" : "Restart") +
    (s.outcome ? button("report", "Report") : "");
  if (prior)
    deck
      .querySelector<HTMLButtonElement>('[data-action="' + prior + '"]')
      ?.focus();
}
function objective() {
  if (s.outcome) return "";
  if (s.mode === "incident") return "";
  if (s.mode === "explore")
    return clock < 9
      ? "Drag to look. Walk with WASD or select a column or console. Use Events to test the system."
      : "";
  if (s.mode === "hack") {
    if (s.transferTicks > 0)
      return (
        "Receiving block   /   " + Math.ceil(s.transferTicks) + " s remaining"
      );
    if (s.phase < 9)
      return "Find .garbage in Files. Set up a decoy, then use +30 s to reach the search at 04:30.";
    if (!s.relay && (s.evidence >= 40 || s.phase >= 10))
      return "Line lost. Relay the transfer to Finch in Files.";
    if (!s.decoyDone)
      return "Open a decoy .garbage folder or send a decoy first.";
    if (s.selected.endsWith("blueprint-archive.bin"))
      return "Download the remaining evidence in six-second blocks.";
    return "Check root/.workspace/.garbage for an archive with a matching signature.";
  }
  if (s.choice)
    return "Decision recorded. Protect the core through the last shift.";
  if (s.phase >= 8)
    return "Review the diverted payments in the shell. Choose which record to save.";
  return [
    "Monitor the shell. Reserve 4 points for the vessel alarm. Use +30 s to advance.",
    "Incoming sessions. Ending them interrupts service.",
    "Inspect the affected user terminals.",
    "Memory is falling. Type COOKIE in the shell to buy time.",
    "Check Authentication and Overlay files. Antivirus costs 2 points.",
    "Rabbit copies are spreading. Flu Shot costs 3 points.",
    "Watch the memory reserve as repairs arrive.",
    "The relay is under trace. Save 4 points for the alarm.",
  ][s.phase];
}
function indicators() {
  const a = s.sections[d],
    score = Math.round(s.evidence);
  display("brief", s.points + " pts / " + objective());
  if (el("status")) {
    display(
      "status",
      `${bankNames[d]} / ${effects[a.effect]} ${Math.round(a.level)}%\n${s.sessions} sessions   CPU ${Math.round(s.cpu)}%   Memory ${Math.round(s.memory)}% free\nKernel ${effects[s.sections[13].effect]}   Vessel ${s.tanker.toUpperCase()}`,
    );
    display("events", s.history.slice(0, 7).join("\n"));
    if (
      s.mode === "defend" &&
      s.phase >= 8 &&
      !s.choice &&
      !el("dilemma").children.length
    )
      el("dilemma").innerHTML =
        '<p>The security office ordered us to erase a worm that diverted ledger payments. The vessel model is unstable. There’s time for one safeguard. Each costs 4 points.</p><div class="row">' +
        button("act-secure vessel", "Secure vessel") +
        button("act-preserve evidence", "Preserve evidence") +
        "</div>";
    if (s.choice) display("dilemma", "Protected " + s.choice);
  }
  const banks = el("bankId") as HTMLSelectElement | null;
  if (banks)
    Array.from(banks.options).forEach((option, i) => {
      const label = bankNames[i] + " / " + effects[s.sections[i].effect];
      if (option.text !== label) option.text = label;
    });
  if (el("progress"))
    (el("progress") as HTMLProgressElement).value =
      score + (s.transfer || 0) * (1 - s.transferTicks / 6);
  const p = el("preview") as HTMLCanvasElement | null;
  if (p) {
    const c = p.getContext("2d")!;
    c.fillStyle = "#050811";
    c.fillRect(0, 0, 440, 66);
    c.fillStyle = "#8ae6ec";
    for (let i = 0; i < 110; i++) {
      const h =
        2 +
        Math.abs(
          Math.sin(i * 0.13 + path.length) *
            Math.cos(i * 2.11 + (opts.reduced ? 0 : clock)),
        ) *
          28;
      c.fillRect(i * 4, 33 - h, 2, h * 2);
    }
  }
}
function refresh() {
  if (!active) return;
  controls();
  document.body.classList.toggle("wide", opts.wide && s.mode === "incident");
  display(
    "location",
    s.mode === "explore"
      ? "GIBSON  /  FLOOR 04"
      : time(s.time) + "  /  " + phases[s.phase].toUpperCase(),
  );
  display(
    "telemetry",
    s.mode === "hack"
      ? roles[s.role].name +
          " · " +
          s.points +
          " pts · " +
          Math.floor(s.evidence) +
          "% evidence"
      : (s.mode === "defend" ? s.points + " pts · " : "") +
          "MEM " +
          Math.floor(s.memory) +
          "% FREE  /  " +
          Math.round(s.health) +
          "% INTEGRITY",
  );
  display("guide", objective());
  display(
    "dialogue",
    opts.subtitles && s.mode === "incident" && !s.outcome && s.time < 355
      ? caption(s)
      : "",
  );
  display("commentary", opts.notes ? notes[s.phase] : "");
  if (!ended && s.outcome) {
    ended = true;
    deckKey = "";
    show("end");
  }
  indicators();
}
function feedbackFor(msg: string) {
  feedback = msg;
  if (el("feedback")) display("feedback", msg);
  else toast(msg);
}
function action(name: string) {
  dirty = true;
  if (name === "skip") {
    skip();
    return;
  }
  if (name === "home") {
    back();
    return;
  }
  if (name === "close") {
    show();
    return;
  }
  if (name === "safe") {
    change("quality", 0);
    save();
    show("settings");
    return;
  }
  if (name === "full") {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (document.documentElement.requestFullscreen)
      void document.documentElement
        .requestFullscreen()
        .catch(() => toast("Fullscreen unavailable"));
    else toast("Fullscreen unavailable");
    return;
  }
  if (name === "settings" || name === "help") {
    show(open === name ? "" : name);
    return;
  }
  if (name === "hack") {
    show("roles");
    return;
  }
  if (name === "defend" || name === "explore") {
    begin(name);
    return;
  }
  if (!active) return;
  if (name === "restart") {
    begin(s.mode, startRole);
    return;
  }
  if (name === "report") {
    show("end");
    return;
  }
  if (name === "pause") {
    paused = !paused;
  }
  if (name === "world") travel(-1);
  if (name === "monitor") travel(15);
  if (name === "travel") travel(d);
  if (name === "camera" && view) {
    if (view.director.free) view.director.free = false;
    else view.director.release();
    show();
  }
  if (["directory", "shell", "chapters", "demos"].includes(name)) {
    feedback = "";
    show(open === name ? "" : name);
  }
  if (name === "browse") {
    path = query = "";
    show("directory");
  }
  if (name === "find") {
    query = (el("query") as HTMLInputElement).value.trim();
    el("files").innerHTML = files(d, query, path);
    if (s.mode === "hack" && !s.outcome)
      feedbackFor(act(s, "search", d, query));
    else
      feedbackFor(
        el("files").querySelectorAll("button").length + " local matches.",
      );
  }
  if (name === "send") {
    const field = el("command") as HTMLInputElement;
    const command = field.value.trim().toLowerCase();
    field.value = "";
    if (command !== "cookie") {
      feedbackFor(
        "This terminal accepts COOKIE. Use the panel for other operations.",
      );
      return;
    }
    name = "act-cookie";
  }
  if (name.startsWith("act-") || name === "advance") {
    const op = name.replace("act-", "");
    if (s.outcome) return;
    if (s.mode === "explore") {
      if (op === "cookie" && !s.sections.some((x) => x.effect === "cookie"))
        return feedbackFor("No cookie demand on the console.");
      const idx =
        op === "cookie"
          ? s.sections.findIndex((x) => x.effect === "cookie")
          : d;
      demo(
        s,
        (
          {
            isolate: "isolate",
            flu: "flu",
            antivirus: "antivirus",
            terminate: "trace",
          } as Record<string, Effect>
        )[op] || "recover",
        idx,
      );
      s.sections[idx].since = clock;
      feedbackFor(s.history[0]);
    } else {
      feedbackFor(act(s, op, d, path));
      if (op !== "advance" && el("feedback"))
        el("feedback").scrollIntoView({ block: "nearest" });
    }
    clock = s.mode === "explore" ? clock : s.time;
  }
  refresh();
}
document.addEventListener("click", (event) => {
  const b = (event.target as HTMLElement).closest("button");
  if (!b) return;
  const a = b.dataset;
  if (a.mode || a.role || active) {
    sound.start();
    sound.click();
  }
  if (a.mode) {
    if (a.mode === "hack") show("roles");
    else begin(a.mode as Mode);
  }
  if (a.role) begin("hack", Number(a.role));
  if (a.action) action(a.action);
  if (a.bind) {
    rebinding = a.bind;
    b.textContent = "Press key";
  }
  if (a.phase) {
    seek(s, Number(a.phase));
    clock = s.time;
    accum = 0;
    paused = false;
    ended = false;
    if (view) view.director.free = false;
    show();
    dirty = true;
    refresh();
  }
  if (a.demo) {
    const e = a.demo as Effect;
    demo(s, e, d);
    s.sections[d].since = clock;
    travel(15);
    toast(effects[e] + " / " + bankNames[d]);
  }
  if (a.entry) {
    const e = entries[Number(a.entry)];
    d = e.bankId;
    path = e.path;
    query = "";
    feedback = act(s, s.outcome ? "inspect" : "select", d, path);
    view?.director.travel(d, opts);
    show("directory");
  }
});
document.addEventListener("input", (event) => {
  const x = event.target as HTMLInputElement;
  if (x.id === "query") {
    query = x.value;
    el("files").innerHTML = files(d, query, path);
  }
  if (x.id === "bankId") {
    d = Number(x.value);
    path = query = feedback = "";
    show(open, false);
    el("bankId").focus();
  }
  if (x.id === "speed") speed = Number(x.value);
  if (x.dataset.option) {
    change(
      x.dataset.option,
      x.type === "checkbox" ? x.checked : Number(x.value),
    );
    save();
    if (x.dataset.option === "quality") show("settings");
  }
  dirty = true;
});
window.addEventListener("keydown", (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  if (!el("boot").hidden) {
    skip();
    e.preventDefault();
    return;
  }
  if (e.code === "Escape") {
    if (open) show();
    else if (active && view && !view.director.free) action("camera");
    else if (active) action("pause");
    return;
  }
  if (rebinding) {
    e.preventDefault();
    if (bind(rebinding, e.code)) {
      save();
      show("settings");
    } else toast("Use a movement key, arrow, digit, Shift or Space.");
    return;
  }
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLSelectElement
  ) {
    if (e.code === "Enter" && ["query", "command"].includes(e.target.id))
      action(e.target.id === "query" ? "find" : "send");
    return;
  }
  if (
    !active ||
    (e.code === "Space" &&
      e.target instanceof HTMLButtonElement &&
      e.target.matches(":focus-visible"))
  )
    return;
  const k = Object.keys(bindings).find((n) => bindings[n] === e.code);
  if (!k) return;
  e.preventDefault();
  if (["settings", "roles", "help", "chapters"].includes(open)) return;
  if (["world", "shell", "pause", "directory"].includes(k)) {
    if (!e.repeat) action(k);
    return;
  }
  if (view && !view.director.free) view.director.release();
  view?.director.keys.add(k);
  dirty = true;
});
window.addEventListener("keyup", (e) => {
  for (const k of Object.keys(bindings))
    if (bindings[k] === e.code) view?.director.keys.delete(k);
});
window.addEventListener("blur", () => view?.director.keys.clear());
let drag: { x: number; y: number; id: number; distance: number } | undefined;
stage.onpointerdown = (e) => {
  if (!active || !view) return;
  stage.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 };
};
stage.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId || !view) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag.distance += Math.hypot(dx, dy);
  if (drag.distance > 4) {
    if (e.pointerType === "touch" && drag.x < innerWidth * 0.32) {
      const keys = view.director.keys;
      if (!view.director.free) view.director.release();
      keys.clear();
      if (Math.abs(dx) > 1) keys.add(dx < 0 ? "west" : "east");
      if (Math.abs(dy) > 1) keys.add(dy < 0 ? "forward" : "back");
    } else view.director.drag(dx, dy, opts);
    dirty = true;
  }
  drag.x = e.clientX;
  drag.y = e.clientY;
};
stage.onpointercancel = () => {
  drag = undefined;
  view?.director.keys.clear();
};
stage.onpointerup = (e) => {
  if (!drag || !view) return;
  const click = drag.distance < 5;
  drag = undefined;
  if (e.pointerType === "touch") view.director.keys.clear();
  if (!click) return;
  const id = view.pick(e.clientX, e.clientY);
  if (id < 0) {
    show();
    return;
  }
  if (id < 15) {
    d = id;
    path = query = feedback = "";
    show("directory");
  } else if (id <= 16) {
    view.director.travel(id, opts);
    show("shell");
  } else show("equipment");
};
function fallback() {
  disabled = true;
  view?.dispose();
  view = undefined;
  disabled = false;
  skip();
  stage.hidden = true;
  document.body.classList.add("fallback");
  toast("3D unavailable. File index and shell controls remain available.");
}
stage.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  disabled = true;
  toast("Graphics paused. Waiting for the display to recover.");
});
stage.addEventListener("webglcontextrestored", () => {
  disabled = false;
  dirty = true;
  last = performance.now();
});
window.addEventListener("resize", () => (dirty = true));
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  if (document.hidden) {
    view?.director.keys.clear();
    sound.update(s, opts, true, speed);
  }
});
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) {
    view?.dispose();
    sound.dispose();
  }
});
let lastUI = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  if (document.hidden || disabled) return;
  const dt = Math.max(0, Math.min(1.5, (now - last) / 1000));
  last = now;
  const wait = holding();
  if (!wait && (!active || loaded || stage.hidden)) {
    if (active && s.mode !== "explore") {
      accum += dt * speed;
      while (accum >= 0.125) {
        step(s, 0.125);
        accum -= 0.125;
      }
      clock = s.time + accum;
    } else clock += dt;
  }
  if (now - lastUI > 90 || dirty) {
    lastUI = now;
    if (active) {
      sound.update(s, opts, wait || (!loaded && !stage.hidden), speed);
      refresh();
    }
  }
  if (!view || !loaded) return;
  const dir = view.director;
  if (
    !dirty &&
    !dir.keys.size &&
    ((wait && !dir.moving) || (!active && opts.reduced))
  )
    return;
  try {
    if (!active) dir.intro(clock, opts);
    else dir.tick(s, Math.min(dt, 0.1), opts);
    view.draw(s, clock, opts, active && s.mode !== "incident" ? d : -1, dt);
    dirty = false;
  } catch (error) {
    console.error(error);
    fallback();
  }
}
requestAnimationFrame(frame);
import("./renderer.ts")
  .then(async ({ renderer }) => {
    if (
      !stage.getContext("webgl2", {
        powerPreference: "high-performance",
        alpha: false,
      })
    ) {
      fallback();
      return;
    }
    view = renderer(stage);
    await view.prewarm();
    loaded = true;
    if (active) {
      view.director.travel(s.mode === "defend" ? 15 : -1, opts, true);
      view.director.free = s.mode !== "incident";
    }
    dirty = true;
  })
  .catch((error) => {
    console.error(error);
    fallback();
  });
