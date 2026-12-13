import type { Options } from "./model.ts";
const key = "bdb.gibson.v1";
const defaults: Record<string, string> = {
  forward: "KeyW",
  back: "KeyS",
  west: "KeyA",
  east: "KeyD",
  fast: "ShiftLeft",
  left: "ArrowLeft",
  right: "ArrowRight",
  up: "ArrowUp",
  down: "ArrowDown",
  pause: "Space",
  world: "KeyV",
  directory: "KeyF",
  shell: "KeyC",
};
export const bindings = { ...defaults };
const motion = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const opts: Options = {
  quality: motion ? 0 : 3,
  reduced: motion,
  steady: motion,
  fov: 57,
  sensitivity: 1,
  invert: false,
  master: 0.78,
  music: 0.64,
  effects: 0.74,
  dialogue: 0.86,
  subtitles: true,
  notes: false,
  wide: false,
};
export const ranges = {
  fov: ["Field of view", 38, 88, 1],
  sensitivity: ["Look sensitivity", 0.2, 2.5, 0.1],
  master: ["Master", 0, 1, 0.01],
  music: ["Music", 0, 1, 0.01],
  effects: ["Effects", 0, 1, 0.01],
  dialogue: ["Dialogue", 0, 1, 0.01],
} as const;
const toggles = {
  reduced: "Reduce motion",
  steady: "Reduce flashing",
  invert: "Invert look",
  subtitles: "Subtitles",
  notes: "Educational notes",
  wide: "Letterbox playback",
};
let scale = 100;
export function save() {
  document.body.classList.toggle("steady", opts.steady || opts.reduced);
  document.documentElement.style.fontSize = scale + "%";
  try {
    localStorage.setItem(key, JSON.stringify({ opts, bindings, scale }));
  } catch {}
}
export function change(name: string, value: number | boolean) {
  if (
    name === "scale" &&
    typeof value === "number" &&
    value >= 90 &&
    value <= 145
  )
    scale = value;
  if (
    name === "quality" &&
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 4
  ) {
    opts.quality = value;
    if (!value) opts.reduced = opts.steady = true;
  }
  if (Object.hasOwn(toggles, name) && typeof value === "boolean")
    opts[name as keyof typeof toggles] = value;
  if (Object.hasOwn(ranges, name) && typeof value === "number") {
    const n = name as keyof typeof ranges;
    if (value >= ranges[n][1] && value <= ranges[n][2]) opts[n] = value;
  }
}
export function bind(action: string, code: string) {
  if (
    !Object.hasOwn(defaults, action) ||
    !/^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Space|Shift(Left|Right))$/.test(
      code,
    )
  )
    return false;
  const old = Object.keys(bindings).find((n) => bindings[n] === code);
  if (old) bindings[old] = bindings[action];
  bindings[action] = code;
  return true;
}
try {
  const stored = JSON.parse(localStorage.getItem(key) || "{}");
  for (const [k, v] of Object.entries(stored.opts || {}))
    change(k, v as number);
  for (const [k, v] of Object.entries(stored.bindings || {}))
    if (typeof v === "string") bind(k, v);
  change("scale", stored.scale);
} catch {}
save();
export function settings() {
  return `<label>Quality <select aria-label="Quality" data-option="quality">${["Accessible", "Low", "Balanced", "High", "Cinematic / Ultra"].map((label, i) => `<option value="${i}" ${opts.quality === i ? "selected" : ""}>${label}</option>`).join("")}</select></label>
    <label>Interface size <input type="range" min="90" max="145" step="5" value="${scale}" data-option="scale"></label>
    ${Object.entries(toggles)
      .map(
        ([n, t]) =>
          `<label>${t}<input type="checkbox" data-option="${n}" ${opts[n as keyof typeof toggles] ? "checked" : ""}></label>`,
      )
      .join("")}
    ${Object.entries(ranges)
      .map(
        ([n, [t, min, max, step]]) =>
          `<label>${t} <input data-option="${n}" type="range" min="${min}" max="${max}" step="${step}" value="${opts[n as keyof typeof ranges]}"></label>`,
      )
      .join("")}
    <small>Spoken dialogue uses a local English voice when available. Music and effects are synthesized on this device.</small>
    <h3>Remap controls</h3><small>Select an action, then press a letter, number, arrow, Shift or Space. Shared keys swap places.</small>
    ${Object.entries(bindings)
      .map(
        ([n, k]) =>
          `<label>${n.toUpperCase()}<button data-bind="${n}">${k}</button></label>`,
      )
      .join("")}`;
}
