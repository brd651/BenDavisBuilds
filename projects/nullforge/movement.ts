import {
  at,
  districts,
  nearest,
  distance,
  routes,
  towerSites,
  type Point,
} from "./scenario.ts";
export const spawn = () => ({
  x: 0,
  z: -17,
  y: 0,
  yaw: 0,
  pitch: 0.31,
  zoom: 6.5,
  vy: 0,
  vx: 0,
  vz: 0,
  heading: 0,
  room: -1,
  upper: false,
  board: false,
  dash: 0,
  land: 0,
});
export type Player = ReturnType<typeof spawn>;
export const obstacles = districts.flatMap((d, i) =>
  towerSites.map(([x, z], j) => ({ ...at(i, x, z), r: j === 4 ? 5 : 4.85 })),
);
export function floor(p: Point, room = -1, upper = false) {
  if (room >= 0) {
    if (upper) return Math.abs(p.x) <= 11 && p.z >= 6 && p.z <= 12 ? 5 : NaN;
    if (Math.abs(p.x) > 13 || Math.abs(p.z) > 15) return NaN;
    if (Math.abs(p.z) < 0.65 && Math.abs(p.x) > 2.35) return NaN;
    if (p.x < -8 && Math.abs(p.z - 12) < 0.5 && p.x > -11) return NaN;
    return 0;
  }
  const d = districts[nearest(p)],
    x = p.x - d.x,
    z = p.z - d.z;
  if (upper)
    return Math.abs(x) <= 11 && Math.abs(z - 6) <= 2.85 ? d.y + 9 : NaN;
  if (
    Math.max(Math.abs(x), Math.abs(z)) <= 24 &&
    Math.abs(x) + Math.abs(z) <= 42
  ) {
    if (Math.abs(x - 12) < 2 && z >= -7 && z <= 5)
      return d.y + Math.min(3, (z + 7) * 0.33);
    return d.y;
  }
  for (const { a, b } of routes) {
    const along = ((p.z - a.z) * (b.z - a.z) + (p.x - a.x) * (b.x - a.x)) / 64;
    if (
      Math.abs(a.x === b.x ? p.x - a.x : p.z - a.z) <= 4.8 &&
      along >= 24 &&
      along <= 40
    )
      return a.y + ((b.y - a.y) * (along - 24)) / 16;
  }
  return NaN;
}
export function blocked(p: Point, room: number, upper: boolean) {
  if (!Number.isFinite(floor(p, room, upper))) return true;
  if (upper) return false;
  if (room >= 0)
    return (
      (Math.abs(p.x) < 2.3 && Math.abs(p.z - 9) < 2.3) ||
      (Math.abs(p.x) > 4.36 && Math.abs(p.z + 2.25) < 1.33) ||
      (Math.abs(p.x) > 8.65 && Math.abs(p.z - 4.49) < 1.82) ||
      (Math.abs(Math.abs(p.x) - 9) < 1.45 && Math.abs(p.z + 7) < 2)
    );
  return obstacles.some((b) => distance(p, b) < b.r);
}
export function place(p: Player, q: Point, room = -1, upper = false) {
  const { x, z } = q,
    zoom = p.zoom;
  Object.assign(p, spawn(), {
    x,
    z,
    room,
    upper,
    zoom,
    y: floor(q, room, upper),
  });
}
export function walk(p: Player, keys: Set<string>, dt: number, heavy = false) {
  const side = +keys.has("KeyD") - +keys.has("KeyA"),
    forward = +keys.has("KeyW") - +keys.has("KeyS");
  const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const v =
    (p.dash > 0
      ? 22
      : p.board
        ? keys.has("Space")
          ? 0
          : sprint
            ? heavy
              ? 20
              : 23
            : heavy
              ? 12
              : 14
        : sprint
          ? 9
          : 5) / Math.max(1, Math.hypot(side, forward));
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw),
    f = Math.min(1, dt * (p.board ? 4 : 14));
  p.vx +=
    ((side * cos + (p.dash > 0 && !forward && !side ? 1 : forward) * sin) * v -
      p.vx) *
    f;
  p.vz +=
    (((p.dash > 0 && !forward && !side ? 1 : forward) * cos - side * sin) * v -
      p.vz) *
    f;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 0.2) {
    const a = Math.atan2(p.vx, p.vz) - p.heading;
    p.heading += Math.atan2(Math.sin(a), Math.cos(a)) * f;
  }
  p.dash -= dt;
  p.land -= dt;
  const y = floor(p, p.room, p.upper);
  for (const k of ["x", "z"] as const) {
    const next = { x: p.x, z: p.z };
    next[k] += dt * (k === "x" ? p.vx : p.vz);
    if (
      !blocked(next, p.room, p.upper) &&
      floor(next, p.room, p.upper) <= Math.max(p.y, y) + 0.8
    )
      p[k] = next[k];
  }
  if (!p.board && keys.has("Space") && p.y <= y + 0.01) p.vy = 8;
  p.vy -= 21 * dt;
  p.y += dt * p.vy;
  const ground = floor(p, p.room, p.upper);
  if (p.y < ground) {
    if (p.vy < -5) p.land = 0.22;
    p.y = ground;
    p.vy = 0;
  }
  if (!Number.isFinite(ground + p.y + p.yaw + p.pitch + p.zoom))
    Object.assign(p, spawn());
  return speed;
}
export function cameraDistance(p: Player) {
  for (let r = 0.5; r < p.zoom; r += 0.24) {
    const q = { x: p.x - Math.sin(p.yaw) * r, z: p.z - Math.cos(p.yaw) * r };
    if (
      p.room >= 0
        ? Math.abs(q.x) > 13 ||
          Math.abs(q.z) > 15 ||
          (!p.upper &&
            Math.abs(q.z) < 0.8 &&
            (Math.abs(q.x) > 2 || Math.abs(p.z) >= 4)) ||
          (Math.abs(q.x) < 2 && Math.abs(q.z - 9) < 2) ||
          (Math.abs(q.x) > 8 && Math.abs(q.z - 4.49) < 1.92 && !p.upper)
        : obstacles.some((b) => distance(q, b) < b.r)
    )
      return Math.max(0.6, r - 0.18);
  }
  return p.zoom;
}
