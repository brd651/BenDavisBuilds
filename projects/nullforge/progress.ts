import { spawn, floor, type Player } from "./movement.ts";
import { districts, facilities } from "./scenario.ts";
import { episodes } from "./episodes.ts";
import type { State } from "./simulation.ts";
export const key = "bdb.nullforge.v2.";
export const defaults = {
  motion: matchMedia("(prefers-reduced-motion:reduce)").matches,
  shake: false,
  sensitivity: 1,
  resolution: 0.82,
  effects: 0.5,
  ambient: 0.22,
  music: 0.22,
  level: 0,
  fov: 1.03,
  events: true,
  shadow: true,
  adaptive: true,
};
function read(k: string) {
  try {
    return JSON.parse(localStorage.getItem(k) || "null");
  } catch {
    return null;
  }
}
export function write(k: string, v: unknown) {
  try {
    localStorage.setItem(key + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
export const options = { ...defaults };
const old = "bdb.nullforge.v1.",
  prefs = read(key + "settings") ?? read(old + "settings") ?? {};
for (const k of Object.keys(defaults) as (keyof typeof defaults)[]) {
  const v = prefs[k];
  if (
    typeof v === typeof defaults[k] &&
    (typeof v === "boolean" || (Number.isFinite(v) && v >= 0 && v <= 2))
  )
    Object.assign(options, { [k]: v });
}
options.level = Math.floor(options.level);
options.resolution = Math.min(1, Math.max(0.45, options.resolution));
options.fov = Math.max(0.65, Math.min(options.fov, 1.4));
export type Save = { p: Player; role: number; sim?: State; peace: boolean };
export const book: {
  xp: number[];
  ratings: number[];
  seen: number[];
  items: string[];
  campaign: number;
  helped: number;
  best: number;
} = {
  xp: [0, 0, 0, 0],
  ratings: [0, 0, 0, 0, 0],
  seen: [0],
  items: [],
  campaign: 0,
  helped: 0,
  best: Number(read(old + "best")) || 0,
};
const loaded = read(key + "profile");
if (
  loaded &&
  ["seen", "items", "xp", "ratings"].every((k) => Array.isArray(loaded[k])) &&
  loaded.xp.length === 4 &&
  loaded.ratings.length === 5
)
  Object.assign(book, loaded);
export function rank(i: number) {
  return ["Cadet", "Guardian", "Warden", "Marshal"][
    Math.min(3, Math.floor(book.xp[i] / 150))
  ];
}
export function reward(role: number, xp: number, item?: string) {
  if (item && book.items.includes(item)) return false;
  if (item) book.items.push(item);
  book.xp[role] += xp;
  write("profile", book);
  return true;
}
export function resumeData(): Save | null {
  const v = read(key + "save"),
    legacy = read(old + "save");
  if (
    !v &&
    legacy &&
    Number.isInteger(legacy.role) &&
    legacy.role >= 0 &&
    legacy.role < 4
  )
    return { p: spawn(), role: legacy.role, peace: false };
  if (
    !v ||
    !Number.isInteger(v.role) ||
    v.role < 0 ||
    v.role > 3 ||
    !v.p ||
    (v.p.room !== -1 && !facilities[v.p.room]) ||
    !Number.isFinite(
      floor(v.p, v.p.room, v.p.upper) + v.p.y + v.p.yaw + v.p.pitch + v.p.zoom,
    )
  )
    return null;
  const s = v.sim;
  if (
    s &&
    (!episodes[s.id] ||
      !Array.isArray(s.units) ||
      s.units.length !== 5 ||
      !s.units.every((u: any) =>
        Number.isFinite(u?.x + u?.z + u?.home?.x + u?.home?.z),
      ) ||
      !Array.isArray(s.errors) ||
      !Number.isFinite(s.elapsed + s.levelTime + s.damage) ||
      s.steps < 0 ||
      s.steps > 4)
  )
    return null;
  return v;
}
export type Incident = ReturnType<typeof event>;
const disturbances = [
  "Rogue courier",
  "Damaged dispatch",
  "Service outage",
  "Unlisted parcel",
  "Stale badge",
  "Stalled crane",
  "Gate fault",
  "Queue overflow",
  "Corrupt cache",
  "Offline relay",
];
export function event(zone: number, index: number) {
  return {
    zone,
    name: disturbances[index % disturbances.length],
    remaining: 75,
    index,
    point: { x: districts[zone].x + 4, z: districts[zone].z + 2 },
  };
}
