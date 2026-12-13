import { instantiate } from "./workshop.ts";
import { horizon, contact } from "./atmosphere.ts";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { part, group, light, hot, mat, gold, ink, chrome } from "./assets.ts";
import foil from "./meshes/foil.glb";
import { hero, type Pose } from "./cast.ts";
import { city, carriage } from "./world.ts";
import { cameraDistance, floor, type Player } from "./movement.ts";
import {
  roles,
  type Point,
  districts,
  nearest,
  facilities,
} from "./scenario.ts";
import { episodes } from "./episodes.ts";
import type { State } from "./simulation.ts";
import { options, type Incident } from "./progress.ts";
export function renderer(canvas: HTMLCanvasElement) {
  horizon(canvas);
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
  scene.fogStart = 28;
  scene.fogEnd = 174;
  const camera = new FreeCamera("follow", new Vector3(0, 6, -10), scene);
  camera.minZ = 0.08;
  camera.maxZ = 360;
  const fill = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
  fill.groundColor = Color3.FromHexString("#685f53");
  fill.intensity = 0.61;
  const sun = new DirectionalLight(
    "sun",
    new Vector3(-0.72, -0.96, 0.52),
    scene,
  );
  sun.intensity = 1.09;
  const glow = new PointLight("bounce", new Vector3(0, 4, 0), scene);
  glow.range = 16;
  glow.intensity = 0.72;
  const rim = new DirectionalLight(
    "rim",
    new Vector3(0.36, -0.27, -0.94),
    scene,
  );
  rim.diffuse = new Color3(0.63, 0.72, 1);
  rim.specular = new Color3(0.72, 0.86, 1);
  rim.intensity = 0.42;
  const world = city(),
    models = roles.map((_, i) => hero(i)),
    beacon = part(group(), gold, 0, 0, 0, 0.74, 0.93, 0.74, "cone");
  beacon.rotation.z = Math.PI;
  const ring = part(group(), light, 0, 0.15, 0, 2, 2, 2, "ring"),
    pulse = part(group(), gold, 0, 0, 0, 1, 2, 1, "ring");
  const shade = contact(group(), "feet");
  const board = instantiate(foil).root;
  const jets = [-1, 1].map((s) =>
    part(board, light, s * 0.42, -0.04, -1.46, 0.151, 0.071, 0.471, "orb"),
  );
  const shuttle = carriage();
  const shield = part(group(), "#48bbec", 0, 0, 0, 3.9, 3.9, 3.9, "orb");
  shield.material!.alpha = 0.26;
  const shot = part(group(), light, 0, 0, 0, 0.39, 0.39, 0.39, "orb");
  const resize = () => engine.resize();
  window.addEventListener("resize", resize);
  let scaled = 0,
    modeLast = "",
    zoneLast = "",
    frames = 0,
    sum = 0;
  function scale(res: number) {
    scaled = res;
    engine.setHardwareScalingLevel(1 / res);
    resize();
  }
  scale(options.resolution);
  return {
    engine,
    scene,
    world,
    scale,
    draw(
      t: number,
      dt: number,
      p: Player,
      role: number,
      speed: number,
      pose: Pose,
      cast: number,
      target: Point | undefined,
      guide: Point | undefined,
      mode: string,
      film: number,
      s?: State,
      event?: Incident,
      ward = false,
    ) {
      const choose = mode === "choose",
        preview = mode === "menu" || choose,
        intro = mode === "intro",
        arrival = mode === "arrival",
        photo = mode === "photo",
        confrontation = mode === "talk" && !!target && target === s?.units[4];
      const zone = p.room < 0 ? nearest(p) : facilities[p.room].zone,
        d = districts[zone],
        ep = s ? episodes[s.id] : undefined;
      const danger = (s && !s.cut ? ep?.zone : event?.zone) === zone;
      scene.fogEnd = intro || arrival ? 248 : 174;
      const color = danger ? (ep?.color ?? hot) : d.tint;
      if (zoneLast !== color + mode + p.room) {
        zoneLast = color + mode + p.room;
        document.body.dataset.sky = danger
          ? "alert"
          : p.room >= 0 || zone === 8
            ? "deep"
            : "city";
        scene.fogColor = Color3.FromHexString(danger ? "#a95a99" : d.haze);
        glow.diffuse = Color3.FromHexString(choose ? roles[role].color : color);
        fill.intensity = p.room >= 0 ? 0.49 : 0.62;
        glow.intensity = p.room >= 0 ? 1.58 : danger ? 1.26 : 0.79;
        sun.intensity = p.room >= 0 ? 0.82 : 1.04;
        sun.diffuse = danger
          ? new Color3(1, 0.43, 0.48)
          : Color3.FromHexString(
              [
                "#fff2d6",
                "#d2e2ff",
                "#ffd594",
                "#ffd9c4",
                "#ede2ff",
                "#f6ecd6",
                "#fff2c6",
                "#ffe8b7",
                "#ffb692",
              ][zone],
            );
      }
      rim.setEnabled(preview || confrontation || photo || mode === "report");
      glow.position.set(p.x + 2, p.y + 4, p.z + (p.room >= 0 ? 3 : 1));
      world.update(
        t,
        dt,
        p,
        s,
        arrival ? film : undefined,
        event,
        mode === "talk",
        options.motion,
        confrontation,
      );
      const height = p.y + (p.board ? 0.51 + 0.066 * Math.sin(t * 4) : 0);
      models.forEach(({ root, animate }, i) => {
        root.setEnabled(
          i === role &&
            !intro &&
            !arrival &&
            !confrontation &&
            (mode !== "travel" || !p.board),
        );
        if (i !== role) return;
        root.position.set(p.x, height, p.z);
        root.rotation.y =
          preview || mode === "report"
            ? Math.PI - 0.4 + 0.19 * Math.sin(t)
            : p.heading;
        animate(
          t,
          dt,
          speed,
          choose && cast > 0
            ? "cast"
            : p.board
              ? "board"
              : p.dash > 0
                ? "dodge"
                : pose,
        );
      });
      const ground = floor(p, p.room, p.upper);
      shade.setEnabled(
        options.shadow &&
          !arrival &&
          !intro &&
          !confrontation &&
          mode !== "travel",
      );
      shade.position.set(p.x, ground + 0.086, p.z);
      shuttle.setEnabled(mode === "travel" && p.board);
      shuttle.position.set(p.x, p.y + 0.63, p.z);
      shuttle.rotation.y = p.heading;
      board.setEnabled(p.board && !confrontation && mode !== "travel");
      board.position.set(p.x, height - 0.14, p.z);
      board.rotation.y = p.heading;
      for (const j of jets)
        j.scaling.z =
          0.29 + Math.min(1.2, speed * 0.054) + 0.09 * Math.sin(t * 19);
      board.rotation.z = 0.055 * Math.sin(t * 2);
      ring.setEnabled(!!target && mode === "play");
      if (target) ring.position.set(target.x, ground + 0.2, target.z);
      beacon.setEnabled(!!guide && mode === "play");
      if (guide)
        beacon.position.set(
          guide.x,
          (p.room < 0 ? districts[nearest(guide)].y : 0) +
            3.75 +
            Math.sin(t * 3) * 0.19,
          guide.z,
        );
      pulse.setEnabled(cast > 0);
      pulse.position.set(p.x, 0.53 + height, p.z);
      pulse.scaling.set(2 + 9 * (1 - cast), 4, 2 + 9 * (1 - cast));
      pulse.material = mat(roles[role].color);
      shield.setEnabled(ward);
      shield.position.set(p.x, height + 1.45, p.z);
      shot.setEnabled(cast > 0 && !!target);
      if (target)
        shot.position.set(
          p.x * cast + target.x * (1 - cast),
          height + 1.44,
          target.z * (1 - cast) + p.z * cast,
        );
      const pos = camera.position;
      camera.fov = preview ? 0.87 : options.fov;
      if (intro || arrival) {
        const k = Math.min(1, film / (arrival ? 5.65 : 7)),
          b = arrival && ep ? districts[ep.zone] : districts[0];
        pos.set(
          b.x + (arrival ? Math.cos(k * 3) * (72 - 35 * k) : -52 + 52 * k),
          b.y + 4 + (arrival ? 62 : 78) * (1 - k),
          b.z + (arrival ? -32 - 28 * (1 - k) : -78 + 60 * k),
        );
        camera.setTarget(
          new Vector3(b.x, b.y + 5 + (arrival ? 43 : -4) * (1 - k), b.z + 6),
        );
      } else if (preview || mode === "report") {
        pos.set(p.x, 1.75 + p.y, p.z - (choose ? 4.81 : 5.08));
        camera.setTarget(new Vector3(p.x - 1.47, 1.68 + p.y, p.z));
      } else if (mode === "travel") {
        pos.set(p.x - 7, p.y + 5, p.z - 10);
        camera.setTarget(new Vector3(p.x, p.y, p.z));
      } else if (confrontation) {
        // Leave the left side for the choices even when approached from behind.
        camera.fov = 0.94;
        const offset = Math.min(3.3, 1.73 * engine.getAspectRatio(camera));
        pos.set(target.x - offset, d.y + 3.95, target.z - 8);
        camera.setTarget(new Vector3(target.x - offset, d.y + 3.65, target.z));
      } else if (mode === "talk" && target) {
        pos.set(p.x + 3, p.y + 2.25, p.z - 3.8);
        camera.setTarget(new Vector3(target.x, p.y + 1.92, target.z));
      } else {
        const r = photo && p.room < 0 ? p.zoom : cameraDistance(p),
          j =
            options.shake && cast > 0 && !options.motion
              ? 0.04 * Math.sin(t * 51)
              : 0;
        if (!photo && r < 2.3) models[role].root.setEnabled(false);
        const close = photo ? Math.min(1, Math.max(0, (3 - r) / 2)) : 0;
        const ideal = new Vector3(
          p.x - r * Math.sin(p.yaw),
          height +
            1.7 +
            (2.955 * [1, 1.065, 0.96, 1.021][role] - 1.7) * close +
            r * p.pitch +
            j,
          p.z - r * Math.cos(p.yaw),
        );
        if (
          options.motion ||
          photo ||
          r < p.zoom ||
          modeLast !== mode ||
          Vector3.Distance(pos, ideal) > 5
        )
          pos.copyFrom(ideal);
        else Vector3.LerpToRef(pos, ideal, Math.min(1, dt * 17), pos);
        camera.setTarget(
          new Vector3(
            p.x,
            height +
              (1 - close) * Math.min(2.16, 1.54 + r * 0.107) +
              close * 2.955 * [1, 1.065, 0.96, 1.021][role],
            p.z,
          ),
        );
      }
      modeLast = mode;
      scene.render();
      if (options.adaptive && mode === "play" && !photo) {
        frames++;
        sum += dt;
        if (frames >= 36) {
          const fps = frames / sum;
          if (fps < 29 && scaled > 0.46) scale(Math.max(0.45, scaled - 0.12));
          else if (fps > 54 && scaled < options.resolution)
            scale(Math.min(options.resolution, scaled + 0.05));
          frames = sum = 0;
        }
      }
    },
  };
}
