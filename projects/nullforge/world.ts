import "@babylonjs/core/Meshes/instancedMesh";
import {
  group,
  part,
  merge,
  ink,
  chrome,
  light,
  steel,
  hot,
  gold,
  bot,
  mat,
  type Node3,
} from "./assets.ts";
import { districts, terminals, distance, type Point } from "./scenario.ts";
import { obstacles } from "./movement.ts";
import type { State } from "./simulation.ts";
export function city() {
  const base = group();
  const rotors: Node3[] = [],
    packets: Node3[] = [],
    residents = districts.map(() => bot("agent")),
    drones = districts.map(() => bot("agent"));
  const stations = terminals.map((t) => {
    const p = group(null, t.x, 0, t.z);
    part(p, ink, 0, 0.52, 0, 1.22, 1, 1.22, "hex");
    part(p, chrome, 0, 1.04, 0, 1.46, 0.15, 1.4, "hex");
    return part(p, light, 0, 1.66, 0, 0.68, 0.68, 0.68);
  });
  // Silhouettes beyond the playable islands.
  for (let i = 0; i < 62; i++) {
    const a = i * 2.4,
      r = 57 + (i % 5) * 6,
      h = 9 + ((i * 17) % 32),
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    part(base, i % 2 ? steel : ink, x, h / 2 - 24, z, 6, h, 6, "hex");
    part(base, i % 3 ? light : gold, x, h - 25, z, 6.1, 0.29, 6.1, "hex");
    part(base, chrome, x, h - 23, z, 4, 3, 4, "cap");
  }
  const zones = districts.map((d, i) => {
    const p = group(null, d.x, 0, d.z);
    part(p, steel, 0, -1.68, 0, 26, 3, 26, "tube");
    part(p, ink, 0, -0.32, 0, 28, 0.63, 28, "tube");
    part(p, d.tint, 0, -0.69, 0, 28.1, 0.23, 28.1, "tube");
    for (let r = 3; r <= 13; r += 5)
      part(p, steel, 0, 0.01, 0, r * 2, 0.38, r * 2, "ring");
    for (let a = 0; a < 8; a++) {
      const spoke = group(p);
      spoke.rotation.y = (Math.PI * a) / 4;
      for (const s of [-1, 1]) {
        part(spoke, d.tint, s * 1.9, 0.02, 8, 0.065, 0.035, 9);
        part(spoke, steel, s * 2.36, 0.02, 7, 0.42, 0.035, 6);
        part(spoke, d.tint, s * 1.9, 0.04, 3.5, 0.31, 0.045, 0.31, "hex");
      }
    }
    if (i) {
      const road = group(base);
      road.rotation.y = Math.atan2(d.x, d.z);
      part(road, steel, 0, -0.36, 18, 7.2, 0.7, 11);
      for (const s of [-1, 1]) {
        part(road, d.tint, s * 3.44, 0.04, 18, 0.2, 0.1, 11);
        part(road, ink, s * 2.6, 0.033, 18, 0.88, 0.06, 11);
        for (let j = 0; j < 4; j++) {
          const mesh = packets.length
            ? (
                packets[0] as import("@babylonjs/core/Meshes/mesh").Mesh
              ).createInstance("packet")
            : part(group(), light, 0, 0, 0, 0.34, 0.32, 0.87);
          mesh.parent = group();
          (mesh.parent as Node3).rotation.y = road.rotation.y;
          mesh.position.set(s * 2.6, 0.42, 0);
          packets.push(mesh);
        }
      }
    }
    merge(p);
    return {
      p,
      loaded: false,
      load() {
        const block = group(p);
        for (const [j, b] of obstacles.slice(4 * i, 4 * i + 4).entries()) {
          const h = 5 + ((i * 3 + j * 5) % 7),
            x = b.x - d.x,
            z = b.z - d.z,
            shape = ["hex", "tube", "box", "hex", "cap"][i];
          part(block, steel, x, h / 2, z, 4.6, h, 4.6, shape);
          part(block, chrome, x, 0.47, z, 5.2, 1, 5.2, "cap");
          for (let k = 2; k < h; k += 1.48) {
            part(block, ink, x, k, z, 4.74, 0.67, 4.74, shape);
            part(block, d.tint, x, k + 0.18, z, 4.79, 0.12, 4.79, shape);
          }
          part(block, chrome, x, h + 0.47, z, 4.9, 1, 4.9, "cap");
          if (i === 1) part(block, gold, x, h + 1, z, 3.2, 3.1, 3.2, "orb");
          if (i === 2)
            for (let n = 0; n < 3; n++)
              part(block, d.tint, x, h + 1 + n * 0.66, z, 2, 0.43, 2);
          if (i === 3) part(block, hot, x, h + 2, z, 1, 5, 1, "cone");
          if (i === 4) part(block, chrome, x, h + 2.1, z, 1, 3.2, 1, "tube");
          const rotor = group(p, x, h + (i === 4 ? 4 : 2), z);
          part(rotor, d.tint, 0, 0, 0, 5.5, 3, 5.5, "ring").rotation.x = 0.36;
          part(rotor, light, 2.7, 0, 0, 0.47, 0.53, 0.48, "orb");
          rotors.push(rotor);
        }
        merge(block);
        this.loaded = true;
      },
    };
  });
  merge(base);
  const arch = group(null, 24, 0, 0);
  for (const s of [-1, 1])
    part(arch, chrome, 0, 2.5, 3.3 * s, 0.85, 5, 0.85, "hex");
  part(arch, gold, 0, 5, 0, 0.7, 0.65, 7);
  const gate = part(arch, light, 0, 2.4, 0, 0.08, 4.8, 6);
  gate.material = mat("#45aee1");
  gate.material.alpha = 0.34;
  const dome = group(null, 0, 0, 36);
  const field = part(dome, "#f241a9", 0, 6, 0, 31, 13, 31, "hex");
  field.material!.alpha = 0.14;
  field.material!.backFaceCulling = false;
  for (let j = 0; j < 6; j++) {
    const p = group(dome);
    p.rotation.y = (j * Math.PI) / 3;
    part(p, hot, 15.4, 6, 0, 0.17, 12, 0.17);
    part(p, gold, 7.7, 14, 0, 16, 0.18, 0.18).rotation.z = -0.25;
  }
  for (let j = 0; j < 4; j++) part(dome, hot, 0, 4 * j, 0, 31, 2.5, 31, "ring");
  merge(dome);
  const wall = part(group(), "#429cff", 0, 2, 24, 7.2, 4, 0.1);
  wall.material!.alpha = 0.48;
  const shield = part(group(), "#4eccff", 0, 1, 0, 3.4, 3.4, 3.4, "orb");
  shield.material!.alpha = 0.2;

  return {
    residents,
    update(t: number, player: Point, s?: State, arrival?: number) {
      const danger = s && !s.contained;
      wall.setEnabled(
        !!s && !s.contained && (s.blocked || s.firewall > s.time),
      );
      shield.setEnabled(!!s && s.ward > s.time);
      shield.position.set(player.x, 1.15, player.z);
      dome.setEnabled(!!s);
      dome.position.y =
        arrival !== undefined ? Math.max(0, 28 - arrival * 10) : 0;
      gate.scaling.y = distance(player, arch.position) < 4 ? 0.02 : 1;
      for (const [i, d] of districts.entries()) {
        const close = distance(player, d) < 33;
        if (close && !zones[i].loaded) zones[i].load();
        const r = residents[i].root,
          dr = drones[i].root;
        dr.setEnabled(close);
        r.setEnabled(close);
        r.position.set(
          d.x + (danger && i === 1 ? 10 : 3 * Math.cos(t * 0.54 + i)),
          1.34 + 0.13 * Math.cos(t * 3 + i),
          d.z + 3 * Math.sin(t * 0.54 + i),
        );
        r.rotation.y = -t * 0.54 - i;
        dr.position.set(
          d.x + 8 * Math.cos(t + i),
          5 + Math.sin(t),
          d.z + 4 * Math.sin(t + i),
        );
        dr.scaling.setAll(0.45);
      }
      for (const [i, m] of stations.entries()) {
        m.rotation.y = t;
        m.rotation.z = 0.78;
        m.material = mat(
          i >= 3 && i < 6 && danger ? hot : districts[Math.floor(i / 3)].tint,
        );
      }
      for (const r of rotors) r.rotation.y = t;
      for (const [i, m] of packets.entries()) {
        m.position.z =
          18 + Math.sign(m.position.x) * (((t * 7 + i * 6) % 24) - 12);
      }
    },
  };
}
