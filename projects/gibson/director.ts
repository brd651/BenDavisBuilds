import {
  Euler,
  Quaternion,
  MathUtils,
  PerspectiveCamera,
  Vector3,
} from "three";
import type { World, Options, State } from "./model.ts";
import { blocked } from "./hall.ts";

type V = [number, number, number];
type Shot = { eye: V; target: V; lens: number };
const clamp = MathUtils.clamp;
const smooth = (x: number) => x * x * (3 - 2 * x);
function shot(eye: V, target: V, lens = 53): Shot {
  return { eye, target, lens };
}
const beats = [0, 9, 4, 6, 0, 1, 1, 8, 2, 11, 13, 12, 0];

export class Director {
  camera = new PerspectiveCamera(55, 1, 0.055, 90);
  keys = new Set<string>();
  free = false;
  fade = 0;
  motion = 0;
  private transit?: {
    shot: Shot;
    elapsed: number;
    eye: Vector3;
    rotation: Quaternion;
    lens: number;
  };
  private velocity = new Vector3();
  private angles = new Euler(0, 0, 0, "YXZ");
  private yaw = 0;
  private pitch = 0;
  private lastShot = -1;
  readonly world: World;
  constructor(world: World) {
    this.world = world;
  }
  private apply(p: Shot) {
    this.camera.position.set(...p.eye);
    this.camera.lookAt(...p.target);
    this.camera.fov = p.lens;
  }
  intro(t: number, o: Options) {
    this.free = false;
    this.fade = this.motion = 0;
    const drift = o.reduced ? 0 : Math.sin(t * 0.077);
    this.apply(
      shot(
        [-1.62 + 0.46 * drift, 2.48 + 0.15 * drift, 4.84 - 0.83 * drift],
        [-1.48, 2.75, -10],
        49,
      ),
    );
  }
  private column(id: number, u: number) {
    const [x, , z] = this.world.centers[id],
      a = Math.sign(x),
      offset = id === 14 ? 1.6 : 0;
    return shot(
      [a * (1.1 + 0.55 * u + offset), 2.3 + u * 0.6, z + 0.75 - u * 0.9],
      [(3.4 + offset) * a, 2.94, z],
      55,
    );
  }
  private wall(u: number) {
    return shot(
      [0.28 - 0.5 * u, 4.65 + u * 0.62, -16.3 - 1.1 * u],
      [0, 5.1, -24.5],
      47,
    );
  }
  private console(u: number) {
    return shot(
      [0.56 - 0.82 * u, 2.74 - 0.18 * u, -4.85 - 0.8 * u],
      [0, 2.45, -7],
      40,
    );
  }
  private cue(s: State, i: number, u: number): Shot {
    const aisle = shot(
      [1.65 - u * 2.35, 1.04 + u * 1.95, 6.4 - u * 6.4],
      [0.35, 2.94, -9],
      47,
    );
    const reverse = shot(
      [-1.02 + u * 0.8, 3.7 + u * 0.63, -20 + 6 * u],
      [0.4, 2.35, 5],
      46,
    );
    const side = shot(
      [-1.94, 1.65 + u * 0.7, -10 - u * 8],
      [-3.6, 3, -14 - u * 7],
      53,
    );
    const hall = shot(
      [1.3 - u * 2.3, 2.25 + 1.1 * u, -9.7 - u * 5],
      [0, 4.62, -24],
      52,
    );
    const desk = shot(
      [2.18 - u * 3.2, 2.9 - u * 0.47, -2.3 - u * 1.1],
      [0.3, 2.1, -7.2],
      49,
    );
    const bank = this.column(beats[s.phase], u),
      wall = this.wall(u),
      monitor = this.console(u);
    // Three deterministic camera movements per thirty-second chapter.
    return (
      [
        [aisle, side, desk],
        [monitor, hall, wall],
        [bank, desk, wall],
        [wall, bank, monitor],
        [hall, wall, this.column(5, u)],
        [wall, bank, this.wall(1 - u)],
        [hall, wall, bank],
        [monitor, reverse, wall],
        [wall, side, hall],
        [wall, bank, monitor],
        [bank, wall, reverse],
        [hall, this.wall(1 - u), aisle],
        [reverse, reverse, reverse],
      ][s.phase]?.[i] ?? aisle
    );
  }
  get moving() {
    return !!this.transit || this.velocity.lengthSq() > 0.001;
  }
  release() {
    this.free = true;
    this.transit = undefined;
    this.motion = this.fade = 0;
    this.angles.setFromQuaternion(this.camera.quaternion, "YXZ");
    this.yaw = this.angles.y;
    this.pitch = this.angles.x;
    this.velocity.set(0, 0, 0);
  }
  travel(id: number, o: Options, instant = false) {
    this.release();
    const p =
      id === 15
        ? this.wall(0.66)
        : id === 16
          ? this.console(0.65)
          : id >= 0
            ? this.column(id, 0.45)
            : shot([0.12, 1.95, 3], [0.2, 2.9, -18], o.fov);
    if (o.reduced || instant) {
      this.apply(p);
      this.release();
      return;
    }
    this.transit = {
      shot: p,
      elapsed: 0,
      eye: this.camera.position.clone(),
      rotation: this.camera.quaternion.clone(),
      lens: this.camera.fov,
    };
  }
  drag(dx: number, dy: number, o: Options) {
    if (!this.free || this.transit) this.release();
    this.yaw -= dx * 0.003 * o.sensitivity;
    this.pitch = clamp(
      this.pitch - dy * 0.003 * o.sensitivity * (o.invert ? -1 : 1),
      -1.49,
      1.49,
    );
  }
  tick(s: State, dt: number, o: Options) {
    const cam = this.camera;
    if (!this.free) {
      const i = Math.min(2, Math.floor(s.elapsed / 10)),
        local = s.elapsed % 10;
      const index = s.phase * 3 + i,
        before = cam.position.clone();
      const u = o.reduced ? 0.35 : smooth(local / 10);
      this.apply(this.cue(s, i, u));
      this.fade =
        o.reduced || o.steady || s.time < 0.5
          ? 0
          : Math.max(0, 1 - Math.min(local, 10 - local) * 2.7) * 0.76;
      if (s.phase === 11 && s.elapsed > 26)
        this.fade = smooth(clamp((s.elapsed - 26) / 3, 0, 1));
      this.motion =
        this.lastShot === index
          ? Math.min(0.6, before.distanceTo(cam.position) * 0.48)
          : 0;
      this.lastShot = index;
      return;
    }
    const tr = this.transit;
    if (tr) {
      const p = clamp((tr.elapsed += dt * 1.04), 0, 1);
      const q = smooth(p);
      this.apply(tr.shot);
      // Opaque only while crossing the console island or a column casing.
      const crossing =
        (tr.eye.z + 7) * (cam.position.z + 7) < 0 || Math.abs(tr.eye.x) > 2.6;
      this.fade =
        (crossing ? 1 : 0.16) * smooth(clamp(Math.min(p, 1 - p) * 3.9, 0, 1));
      cam.position.lerp(tr.eye, 1 - q);
      cam.position.y += Math.sin(p * Math.PI) * 0.27;
      cam.quaternion.slerp(tr.rotation, 1 - q);
      cam.fov = MathUtils.lerp(tr.lens, tr.shot.lens, q);
      if (p === 1) this.release();
      return;
    }
    const pad = navigator.getGamepads?.()[0];
    const axis = (i: number) =>
      Math.abs(pad?.axes[i] || 0) > 0.16 ? pad!.axes[i] : 0;
    const dir = (a: string, b: string) =>
      Number(this.keys.has(a)) - Number(this.keys.has(b));
    this.drag(
      (dir("right", "left") + axis(2)) * dt * 460,
      (dir("down", "up") + axis(3)) * dt * 460,
      o,
    );
    const x = dir("east", "west") + axis(0),
      z = dir("back", "forward") + axis(1);
    cam.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    const move = new Vector3(x, 0, z).applyEuler(
      this.angles.set(0, this.yaw, 0, "YXZ"),
    );
    move
      .clampLength(0, 1)
      .multiplyScalar(
        3.2 * (this.keys.has("fast") ? 1.6 : 1) * (o.reduced ? 0.56 : 1),
      );
    this.velocity.lerp(move, 1 - Math.exp(-dt * (o.reduced ? 18 : 5)));
    const next = cam.position.clone().addScaledVector(this.velocity, dt);
    if (this.velocity.lengthSq() > 0.001) {
      if (!blocked(next.x, cam.position.z)) cam.position.x = next.x;
      if (!blocked(cam.position.x, next.z)) cam.position.z = next.z;
      cam.position.y = MathUtils.damp(cam.position.y, 1.78, 4, dt);
    }
    cam.fov = MathUtils.damp(cam.fov, o.fov, 6, dt);
    this.motion = Math.min(0.55, this.velocity.length() * 0.08);
  }
}
