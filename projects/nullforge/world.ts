import "@babylonjs/core/Meshes/instancedMesh";
import {
  group,
  part,
  merge,
  ink,
  steel,
  chrome,
  light,
  hot,
  gold,
  mat,
  lathe,
  type Node3,
} from "./assets.ts";
import { structure, chamber } from "./architecture.ts";
import { hero, bot } from "./cast.ts";
import {
  at,
  districts,
  nearest,
  facilities,
  distance,
  routes,
  type Place,
  type Point,
} from "./scenario.ts";
import { episodes } from "./episodes.ts";
import type { Player } from "./movement.ts";
import type { State } from "./simulation.ts";
import type { Incident } from "./progress.ts";
export function carriage() {
  const n = group();
  part(n, chrome, 0, 0, 0, 3.1, 1.88, 7.2, "orb");
  part(n, ink, 0, 0.29, 0, 2.94, 1.79, 6.21, "orb");
  for (const s of [-1, 1]) {
    part(n, gold, s * 1.08, -0.39, 0, 0.57, 0.71, 6.39, "orb");
    for (let j = 0; j < 3; j++)
      part(n, light, s * 1.366, 0.21, j * 1.23 - 1.31, 0.14, 0.54, 0.88);
    part(n, hot, s * 0.91, -0.42, -2.91, 0.38, 0.38, 0.62, "orb");
  }
  merge(n);
  return n;
}
export function city() {
  const outskirts = group(),
    land = group();
  outskirts.parent = land;
  for (let j = 0; j < 86; j++) {
    const a = j * 2.4,
      r = 109 + (j % 7) * 8,
      x = r * Math.cos(a),
      z = r * Math.sin(a),
      h = 8 + ((j * 13) % 47);
    part(outskirts, j % 2 ? steel : ink, x, h / 2 - 10, z, 8, h + 20, 8, "hex");
    part(outskirts, chrome, x, h + 1, z, 7.8, 2, 7.8, "cap");
    part(outskirts, j % 3 ? light : gold, x, h - 2, z, 8.2, 0.54, 8.2, "hex");
    if (j % 3) part(outskirts, steel, x, h + 5, z, 1.54, 12, 1.52, "cone");
  }
  for (let i = 0; i < 9; i++) {
    const d = districts[i];
    part(outskirts, ink, d.x, d.y - 2.6, d.z, 47, 4, 47);
    part(outskirts, d.tint, d.x, d.y - 1, d.z, 47.4, 0.56, 47.4);
  }
  const packets = part(land, light, 0, 0, 0, 0.45, 0.26, 1.32);
  const tracks = routes.map(({ a, b }, j) => {
    const n = group(
      outskirts,
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      (a.z + b.z) / 2,
    );
    n.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    const bridge = group(n);
    bridge.rotation.x = -Math.atan2(b.y - a.y, 16);
    const len = Math.hypot(16, b.y - a.y);
    part(bridge, steel, 0, -0.44, 0, 10, 0.84, len + 0.6);
    for (const s of [-1, 1]) {
      part(bridge, ink, s * 3.54, 0.01, 0, 1.65, 0.16, len);
      part(bridge, s > 0 ? gold : light, s * 3.46, 0.11, 0, 0.22, 0.09, len);
      part(bridge, chrome, s * 4.86, 0.72, 0, 0.18, 1.38, len);
    }
    part(n, ink, 7, 6.2, 0, 0.68, 0.74, 64);
    part(n, light, 7, 6.5, 0, 0.75, 0.12, 64);
    for (const z of [-18, 18]) part(n, steel, 7, 1, z, 0.64, 10, 0.68, "hex");
    const line = group(land, n.position.x, n.position.y, n.position.z);
    line.rotation.y = n.rotation.y;
    const train = carriage();
    train.parent = line;
    const lane = group(line);
    lane.rotation.x = bridge.rotation.x;
    const streams = Array.from({ length: 6 }, (_, k) => {
      const a = j + k ? packets.createInstance("stream") : packets;
      a.parent = lane;
      return a;
    });
    return { train, streams, line };
  });
  merge(outskirts);
  const lod = districts.map((d, i) => {
    const block = group();
    for (let j = -1; j <= 1; j++) {
      const h = j === 0 ? (i ? 22 : 36) : 15 + i;
      part(block, steel, j * 15, h / 2, 15, 8, h, 8, "tube");
      part(block, d.tint, j * 15, h - 1, 15, 8.1, 1, 8.1, "tube");
      part(block, chrome, j * 15, h + 1, 15, 5, 6, 5, "cone");
    }
    merge(block);
    block.parent = land;
    block.position.set(d.x, d.y, d.z);
    return block;
  });
  const loaded = new Map<number, ReturnType<typeof structure>>();
  let room = -1,
    hall: ReturnType<typeof chamber> | undefined;
  const people = Array.from({ length: 4 }, (_, i) => hero(i, true));
  const workers = Array.from({ length: 7 }, () => bot("civil"));
  const alarm = part(group(), hot, 0, 0, 0, 12, 1.25, 12, "ring");
  const crystal = part(group(), gold, 0, 0, 0, 0.67, 1, 0.67, "hex");
  const eventBot = bot("crawler");
  const gate = part(group(), "#5bc8eb", 64, 4, -18, 9, 8, 0.26);
  gate.material!.alpha = 0.36;
  const cage = group();
  const glass = part(cage, "#db49ff", 0, 17, 0, 62, 35, 62, "hex");
  glass.material!.alpha = 0.1;
  glass.material!.backFaceCulling = false;
  for (let j = 0; j < 10; j++) {
    const joint = group(cage);
    joint.rotation.y = (j * Math.PI) / 5;
    part(joint, hot, 30, 17, 0, 0.25, 34, 0.25);
    part(joint, gold, 15, 39, 0, 32, 0.19, 0.24).rotation.z = -0.32;
  }
  for (const y of [1, 13, 30, 34]) part(cage, hot, 0, y, 0, 60, 4, 60, "ring");
  merge(cage);
  const hazards = Array.from({ length: 12 }, (_, i) =>
    part(group(), hot, 0, 0, 0, 0.14, 0.62, 0.14, "hex"),
  );
  const bars = Array.from({ length: 4 }, () =>
    part(group(), hot, 0, 1, 0, 2.6, 2, 2.6, "ring"),
  );
  let chapter = -1,
    enemies: ReturnType<typeof bot>[] = [];
  const botNames = ["Coda", "Vale", "Finn", "Ada", "Tock", "Sable", "Delta"];
  const civilians: Place[] = [];
  return {
    civilians,
    update(
      t: number,
      dt: number,
      p: Player,
      s?: State,
      arrival?: number,
      event?: Incident,
      talk = false,
      reduce = false,
      confrontation = false,
    ) {
      const zone = p.room < 0 ? nearest(p) : facilities[p.room].zone,
        d = districts[zone],
        ep = s ? episodes[s.id] : undefined;
      const danger = (s && !s.cut ? ep?.zone : event?.zone) === zone;
      const inCity = p.room === -1;
      if (room !== p.room) {
        hall?.p.dispose();
        room = p.room;
        hall = room >= 0 ? chamber(room) : undefined;
      }
      land.setEnabled(inCity);
      if (inCity) {
        for (const [i, m] of loaded)
          if (distance(p, districts[i]) > 94 && i !== ep?.zone) {
            m.p.dispose();
            loaded.delete(i);
          }
        for (const [i, place] of districts.entries()) {
          const r = distance(p, place);
          if ((r < 42 || i === ep?.zone) && !loaded.has(i)) {
            const n = structure(i);
            n.p.parent = land;
            loaded.set(i, n);
          }
          const n = loaded.get(i),
            show = !!n && (r < 53 || i === ep?.zone);
          lod[i].setEnabled(!show);
          if (n) {
            n.p.setEnabled(show);
            if (show && !reduce)
              for (const [k, rot] of n.machinery.entries())
                rot.rotation.y =
                  t * (0.45 + k * 0.21) * (danger && zone === i ? 2 : 1);
          }
        }
        for (const [i, { line, train, streams }] of tracks.entries()) {
          const close = distance(p, line.position) < 54;
          line.setEnabled(close);
          if (!close) continue;
          train.position.set(7, 7.68, Math.sin(t * 0.32 + i) * 25);
          train.rotation.y = Math.cos(t * 0.32 + i) > 0 ? 0 : Math.PI;
          streams.forEach((m, k) => {
            const dir = k % 2 ? 1 : -1;
            m.position.set(
              3.56 * dir,
              0.47,
              dir * (((t * (danger ? 3 : 8) + k * 5) % 16) - 8),
            );
          });
        }
      } else if (hall) {
        hall.core.rotation.y = t * (danger ? 1.9 : 0.66);
        hall.monitor.position.y = 3.94 + 0.12 * Math.sin(t * 3);
        hall.doors.forEach(
          (m, j) =>
            (m.position.x = (j ? 1 : -1) * (Math.abs(p.z) < 4 ? 3.22 : 1.07)),
        );
      }
      gate.setEnabled(inCity && zone === 3);
      gate.scaling.y = distance(gate.position, p) < 5 ? 0.12 : 8;
      alarm.setEnabled(inCity && danger);
      alarm.position.set(d.x, d.y + 0.16, d.z);
      alarm.scaling.setAll(reduce ? 15 : 10 + ((t * 5) % 22));
      crystal.setEnabled(inCity);
      crystal.position.set(d.x + 9, d.y + 1.45, d.z + 12);
      crystal.rotation.z = 0.7;
      crystal.rotation.y = t;
      civilians.length = 0;
      const baseY = inCity ? d.y : 0;
      for (const [i, m] of people.entries()) {
        const active = inCity || i < 2;
        m.root.setEnabled(active);
        if (!active) continue;
        const worker = i > 0,
          working = i === 1 || i === 3,
          retreat = worker && danger;
        let x = inCity ? [-7, 6, -7, 4][i] : i ? 6 : -6,
          z = inCity ? [-3, 0, -8, -14][i] : i ? 6 : -5;
        const stride = Math.sin(t * 0.51 + i),
          go = worker && !retreat && Math.abs(stride) < 0.84;
        if (retreat) {
          x = [0, 8, -10, 10][i];
          z = inCity ? -8 + i * 4 : -11;
        } else if (worker) {
          if (working) z += Math.max(-0.84, Math.min(0.84, stride)) * 4;
          else x += stride * 4;
        }
        const q = inCity ? at(zone, x, z) : { x, z },
          near = distance(p, q) < 4;
        m.root.position.set(q.x, baseY, q.z);
        if (inCity && i !== 0 && distance(q, p) < 1.35)
          m.root.setEnabled(false);
        m.root.rotation.y = near
          ? Math.atan2(p.x - q.x, p.z - q.z)
          : !worker || retreat
            ? Math.PI
            : working
              ? Math.cos(t * 0.51 + i) > 0
                ? 0
                : Math.PI
              : 1.57;
        m.root.scaling.setAll(i === 0 ? 0.92 : 0.78);
        if (i === 0 || distance(p, q) < 14 || Math.floor(t * 15) % 3 === i % 3)
          m.animate(
            t + i,
            dt,
            go ? 4 : 0,
            near && talk ? "talk" : !go && worker ? "heal" : "idle",
          );
        if (i > 0)
          civilians.push({
            ...q,
            id: "citizen",
            index: i,
            name: botNames[(zone + i) % 7],
          });
      }
      workers.forEach(({ root, shell, blade }, i) => {
        root.setEnabled(inCity || i < 2);
        const fly = i < 3 ? 1.25 : 5.2;
        root.position.set(
          (inCity ? d.x : 0) + Math.cos(t * 0.43 + i) * (inCity ? 10 : 5),
          baseY + fly + Math.sin(t * 2 + i) * 0.23,
          (inCity ? d.z : 0) + Math.sin(t * 0.43 + i) * (inCity ? 8 : 4),
        );
        shell.material = mat(danger && i < 2 ? hot : light);
        blade.rotation.y = t * 3;
        root.rotation.y = t * 0.43 + i;
      });
      eventBot.root.setEnabled(!!event && inCity);
      if (event)
        eventBot.root.position.set(
          event.point.x,
          districts[event.zone].y + 1,
          event.point.z,
        );
      if (chapter !== (s?.id ?? -1)) {
        enemies.forEach((b) => b.root.dispose());
        chapter = s?.id ?? -1;
        enemies = s?.units.map((u) => bot(u.kind, chapter)) ?? [];
      }
      const active =
        !!s && inCity && distance(p, districts[episodes[s.id].zone]) < 65;
      cage.setEnabled(active && !s?.cut);
      hazards.forEach((m) => m.setEnabled(!!danger));
      if (danger)
        hazards.forEach((m, j) => {
          m.position.set(
            (inCity ? d.x : 0) + Math.sin(j * 3) * 9,
            baseY + ((t * (1 + (j % 4)) + j) % 7),
            (inCity ? d.z : 0) + Math.cos(j * 3) * 9,
          );
          m.rotation.z = t + j;
        });
      bars.forEach((m) => m.setEnabled(false));
      if (!s || !ep) return;
      const area = districts[ep.zone];
      cage.position.set(
        area.x,
        area.y + (arrival === undefined ? 0 : Math.max(0, 58 - arrival * 12)),
        area.z,
      );
      cage.rotation.y = ep.zone * 0.54;
      for (const m of cage.getChildMeshes())
        if (
          m.material?.name === hot ||
          episodes.some((e) => e.color === m.material?.name)
        )
          m.material = mat(ep.color);
      for (const [i, b] of enemies.entries()) {
        const u = s.units[i];
        const escape =
          i === 4 && s.cut
            ? Math.min(1, reduce ? 1 : (s.elapsed - s.cut) / 1.4)
            : 0;
        b.root.setEnabled(active && escape < 1);
        if (i === 4) b.root.scaling.setAll(1.76 * (1 - escape));
        b.root.position.set(
          u.x,
          area.y +
            10 * escape +
            (i === 4 ? 4 : u.kind === "crawler" ? 0.73 : 1.48) +
            Math.sin(t * 3 + i) * 0.16,
          u.z,
        );
        b.root.rotation.y =
          i === 4 && confrontation ? 0.2 : Math.atan2(u.x - p.x, u.z - p.z);
        b.blade.rotation.y =
          u.kind === "crawler" ? 0.32 * Math.sin(t * 12) : t * 2;
        b.shell.material = mat(
          u.held
            ? gold
            : u.infected && (u.revealed || (u.kind !== "spy" && i !== 3))
              ? ep.color
              : light,
        );
        if (i < 4 && active && (u.held || u.freeze > s.elapsed)) {
          bars[i].setEnabled(true);
          bars[i].position.set(
            u.x,
            area.y + 0.92 + Math.sin(t * 3) * 0.69,
            u.z,
          );
          bars[i].material = mat(u.held ? gold : light);
        }
      }
    },
  };
}
