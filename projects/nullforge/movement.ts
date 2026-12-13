import { districts, distance, type Point } from "./scenario.ts";
export const obstacles = districts.flatMap((d) =>
  [-1, 1].flatMap((s) =>
    [-1, 1].map((n) => ({ x: d.x + s * 8, z: d.z + n * 7, r: 2.75 })),
  ),
);
export function ground({ x, z }: Point) {
  return (
    districts.some((d) => distance(d, { x, z }) <= 14) ||
    (Math.max(Math.abs(x), Math.abs(z)) < 36 &&
      Math.min(Math.abs(x), Math.abs(z)) < 3.6)
  );
}
export const spawn = () => ({
  x: 0,
  z: -5,
  y: 0,
  yaw: 0,
  pitch: 0.34,
  zoom: 6,
  vy: 0,
  vx: 0,
  vz: 0,
  heading: 0,
});
export type Player = ReturnType<typeof spawn>;
export function walk(p: Player, keys: Set<string>, dt: number) {
  const side = +keys.has("KeyD") - +keys.has("KeyA"),
    forward = +keys.has("KeyW") - +keys.has("KeyS");
  const v =
    (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 10 : 5) /
    Math.max(1, Math.hypot(side, forward));
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw),
    f = Math.min(1, dt * 13);
  p.vx += ((side * cos + forward * sin) * v - p.vx) * f;
  p.vz += ((forward * cos - side * sin) * v - p.vz) * f;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 0.2) {
    const a = Math.atan2(p.vx, p.vz) - p.heading;
    p.heading += Math.atan2(Math.sin(a), Math.cos(a)) * f;
  }
  p.x += dt * p.vx;
  p.z += dt * p.vz;
  for (const b of obstacles) {
    const d = distance(p, b);
    if (d < b.r) {
      p.x = b.x + (d ? (p.x - b.x) / d : 1) * b.r;
      p.z = b.z + (d ? (p.z - b.z) / d : 0) * b.r;
    }
  }
  if (keys.has("Space") && p.y === 0 && ground(p)) p.vy = 8;
  p.vy -= 21 * dt;
  p.y += dt * p.vy;
  if (p.y < 0 && p.y > -0.66 && ground(p)) {
    p.y = 0;
    p.vy = 0;
  }
  if (
    !Number.isFinite(p.x + p.z + p.y + p.yaw + p.pitch + p.zoom) ||
    p.y < -6 ||
    Math.hypot(p.x, p.z) > 55
  )
    Object.assign(p, spawn());
  return speed;
}
export function cameraDistance(p: Player) {
  for (let r = 0.6; r < p.zoom; r += 0.22) {
    const q = { x: p.x - Math.sin(p.yaw) * r, z: p.z - Math.cos(p.yaw) * r };
    if (obstacles.some((b) => distance(q, b) < b.r)) return r - 0.2;
  }
  return p.zoom;
}
