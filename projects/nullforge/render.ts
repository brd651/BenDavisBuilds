import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import {
  hero,
  bot,
  part,
  group,
  light,
  hot,
  mat,
  gold,
  ink,
} from "./assets.ts";
import { city } from "./world.ts";
import { cameraDistance, type Player } from "./movement.ts";
import { roles, type Point, puppet } from "./scenario.ts";
import type { State } from "./simulation.ts";
export function renderer(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, false, {
    alpha: true,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  engine.canvasTabIndex = -1;
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0, 0, 0, 0);
  scene.skipPointerMovePicking = true;
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = Color3.FromHexString("#9585d2");
  scene.fogStart = 21;
  scene.fogEnd = 76;
  const camera = new FreeCamera("follow", new Vector3(0, 6, -10), scene);
  camera.minZ = 0.08;
  camera.maxZ = 105;
  camera.fov = 1;
  const fill = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
  fill.groundColor = Color3.FromHexString("#7764ab");
  fill.intensity = 0.84;
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.7), scene);
  sun.intensity = 1.12;
  const world = city(),
    models = roles.map((_, i) => hero(i));
  const enemies = puppet.units.map((u) => bot(u.kind));
  const ring = part(group(), light, 0, 0.15, 0, 2, 2, 2, "ring"),
    pulse = part(group(), gold, 0, 0, 0, 1, 2, 1, "ring");
  const beacon = part(group(), gold, 0, 3.4, 0, 0.68, 0.76, 0.68, "cone");
  beacon.rotation.z = Math.PI;
  beacon.setEnabled(false);
  const shade = part(group(), ink, 0, 0.065, 0, 1.4, 0.018, 1.1, "tube");
  const resize = () => engine.resize();
  window.addEventListener("resize", resize);
  return {
    world,
    beacon,
    engine,
    scene,
    scale(res: number) {
      engine.setHardwareScalingLevel(1 / res);
      resize();
    },
    draw(
      t: number,
      dt: number,
      p: Player,
      role: number,
      speed: number,
      cast: number,
      target: Point | undefined,
      mode: string,
      s?: State,
      reduce = false,
      shake = false,
    ) {
      const preview = mode === "menu" || mode === "choose",
        intro = mode === "intro",
        arrival = mode === "arrival";
      world.update(t, p, s, arrival ? t : undefined);
      sun.diffuse =
        s && !s.contained
          ? new Color3(1, 0.48, 0.52)
          : new Color3(1, 0.86, 0.73);
      models.forEach(({ root, animate }, i) => {
        root.setEnabled(i === role && !intro && !arrival);
        if (i !== role) return;
        root.position.set(p.x, p.y, p.z);
        root.rotation.y = preview
          ? Math.PI - 0.38 + Math.sin(t) * 0.21
          : p.heading;
        animate(t, dt, speed / 10, p.y > 0.01, cast);
      });
      shade.position.set(p.x, 0.067, p.z);
      enemies.forEach(({ root, shell }, i) => {
        const u = s?.units[i];
        root.setEnabled(!!u?.active && !(u.held && u.kind !== "agent"));
        if (!u) return;
        root.position.set(
          u.x,
          (u.kind === "puppeteer" ? 3.6 : u.held ? 0.63 : 1.38) +
            Math.sin(t * 3 + i) * 0.15,
          u.z,
        );
        root.rotation.y = Math.atan2(u.x - p.x, u.z - p.z);
        shell.material = mat(u.held ? gold : u.bad ? hot : light);
      });
      if (mode !== "play") beacon.setEnabled(false);
      ring.setEnabled(!!target && mode === "play");
      if (target) ring.position.set(target.x, 0.18, target.z);
      pulse.setEnabled(cast > 0);
      pulse.position.set(p.x, 0.42 + p.y, p.z);
      pulse.scaling.set(2 + 8 * (1 - cast), 4, 2 + 8 * (1 - cast));
      pulse.material = mat(roles[role].color);
      const pos = camera.position;
      if (intro || arrival) {
        const k = Math.min(1, t / (arrival ? 3 : 6));
        pos.set(
          3 * Math.sin(k * 5),
          2 + 12 * Math.sin(k * 2.7),
          arrival ? 13 + 17 * k : -29 + 30 * k,
        );
        camera.setTarget(new Vector3(0, arrival ? 4 : 2, arrival ? 37 : 18));
      } else if (preview) {
        pos.set(p.x, 1.44, p.z - (mode === "choose" ? 3.55 : 4.25));
        camera.setTarget(new Vector3(p.x - 1.13, 1.41, p.z));
      } else {
        const r = cameraDistance(p),
          j = shake && cast > 0 ? 0.035 * Math.sin(t * 51) : 0;
        const ideal = new Vector3(
          p.x - r * Math.sin(p.yaw),
          p.y + 1.55 + r * p.pitch + j,
          p.z - r * Math.cos(p.yaw),
        );
        if (reduce || r < p.zoom || Vector3.Distance(pos, ideal) > 5)
          pos.copyFrom(ideal);
        else Vector3.LerpToRef(pos, ideal, Math.min(1, dt * 17), pos);
        camera.setTarget(new Vector3(p.x, 2.18 + p.y, p.z));
      }
      scene.render();
    },
  };
}
