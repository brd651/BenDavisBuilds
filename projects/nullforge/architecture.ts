import { contact } from "./atmosphere.ts";
import {
  ink,
  light,
  steel,
  chrome,
  hot,
  gold,
  group,
  part,
  lathe,
  deck,
  merge,
  consoleUnit,
  sign,
  type Node3,
} from "./assets.ts";
import { neighborhood, roomDetails } from "./details.ts";
import { districts, facilities, towerSites } from "./scenario.ts";
import { instantiate } from "./workshop.ts";
import citadel from "./meshes/citadel.glb";
import fins from "./meshes/fins.glb";
import cell from "./meshes/cell.glb";
import lock from "./meshes/lock.glb";
import bank from "./meshes/bank.glb";
import socket from "./meshes/socket.glb";
import bay from "./meshes/bay.glb";
export function structure(i: number) {
  const d = districts[i],
    c = d.tint,
    p = group(),
    machinery: Node3[] = [];
  deck(p, c, 48, 48);
  neighborhood(p, i);
  part(p, ink, 0, -2, 0, 47, 3, 47);
  part(p, c, 0, -1.5, 0, 47.5, 0.25, 47.5);
  for (let j = 0; j < 4; j++) {
    const n = group(p);
    n.rotation.y = (j * Math.PI) / 2;
    for (const s of [-1, 1]) {
      for (const x of [3.1, 4.25])
        part(n, x > 4 ? chrome : c, s * x, 0.025, 14, 0.153, 0.044, 20);
      for (let k = 0; k < 10; k++)
        part(n, steel, s * 3.69, 0.022, 5.9 + k * 1.84, 0.67, 0.032, 1.6);
      for (let k = 0; k < 6; k++)
        part(n, steel, s * (6 + 3 * k), 0.56, 23.64, 0.23, 1.1, 0.28);
      part(n, chrome, s * 14, 1.16, 23.64, 17, 0.135, 0.16);
    }
  }
  for (const r of [5, 6, 16])
    part(p, r === 6 ? c : chrome, 0, 0.031, 0, r * 2, 0.6, r * 2, "ring");
  for (const [j, [x, z]] of towerSites.entries()) {
    const h =
      j === 4
        ? [39, 25, 21, 24, 27, 32, 31, 20, 15][i]
        : [17, 21, 22, 16][j] + ((i * 7 + j * 4) % 9);
    const t = group(p, x, 0, z);
    const rot = group(null, x, h + 0.65, z);
    machinery.push(rot);
    if (i === 0 && j === 4) {
      sign(t, d.code, c, 0, 6.92, -5.14, 6.45);
      continue;
    }
    if (j !== 4 && (i === 0 || j === 1 || j === 2)) continue;
    if (i === 6) {
      lathe(t, chrome, 0, h, 0, [
        [0, 2.3],
        [0.8, 2.2],
        [1, 3.36],
        [1.27, 3.36],
        [1.79, 1.64],
        [5, 0.47],
        [8, 0.01],
      ]);
      for (let k = 0; k < (j === 4 ? 3 : 1); k++)
        part(
          rot,
          c,
          0,
          k * 1.57,
          0,
          10 + k * 1.69,
          4,
          10 + k * 1.69,
          "ring",
        ).rotation.x = i === 6 ? 1.5 : 0.18;
    } else if (i === 1) {
      part(t, c, 0, h + 1.8, 0, 6, 6, 6, "orb");
      for (let a = 0; a < 3; a++) {
        const r = part(rot, chrome, 0, 1.14, 0, 8.7, 3, 8.7, "ring");
        r.rotation.x = 0.48 + a * 0.92;
      }
    } else if (i === 4) {
      part(t, ink, 0, h + 0.93, 0, 1.5, 3, 1.5, "tube");
      lathe(
        rot,
        chrome,
        0,
        2,
        0,
        [
          [0, 0],
          [0.1, 1.47],
          [0.65, 2.8],
          [1.7, 4.14],
          [1.81, 4.15],
          [1, 2.6],
          [0.4, 0],
        ],
        20,
      ).rotation.x = 0.91;
      part(rot, c, 0, 3.5, 2, 0.53, 1, 1, "orb");
    } else if (i === 3) {
      part(t, ink, 0, h + 1, 0, 5, 3, 5, "hex");
      part(rot, hot, 0, 2, 0, 2, 2, 2, "orb");
      for (let a = 0; a < 3; a++)
        part(t, chrome, a * 1.6 - 1.6, h + 3, 0, 0.29, 4 + a, 0.29, "tube");
    } else if (i === 5) {
      for (let a = 0; a < 4; a++)
        part(
          t,
          a % 2 ? chrome : c,
          0,
          h + a * 0.71,
          0,
          6 - a,
          0.62,
          6 - a,
          "hex",
        );
    } else {
      for (let a = 0; a < 3; a++) {
        part(t, chrome, a * 2 - 2, h + 1 + a, 0, 1.57, 4 + a * 2, 1.57, "tube");
        part(t, c, a * 2 - 2, h + 3 + a * 2, 0, 1.62, 0.56, 1.62, "tube");
      }
      for (let a = 0; a < 4; a++)
        part(rot, gold, 0, 1, 0, 10, 0.36, 0.34).rotation.y = (a * Math.PI) / 4;
    }
    if (j === 4) {
      sign(t, d.code, c, 0, 7, -4.42, 7.5);
      part(t, ink, 0, 1.94, -4.34, 4.5, 3.9, 0.68);
      for (const s of [-1, 1])
        part(t, chrome, s * 2.17, 2, -4.72, 0.42, 4, 0.48);
    }
  }
  // Rooftop concourse and service ramp.
  part(p, steel, 0, 8.72, 6, 22, 0.55, 5.74);
  for (const s of [-1, 1]) {
    part(p, c, 0, 8.75, 6 + s * 2.89, 22, 0.16, 0.1);
    for (const x of [-10, 10])
      part(p, chrome, x, 4.3, 6 + s * 2.4, 0.57, 8.67, 0.57, "hex");
  }
  for (const s of [-1, 1]) {
    for (let k = -4; k <= 4; k++) {
      const x = k * 2.39;
      part(p, ink, x, 8.42, 6 + s * 2.8, 2.25, 0.17, 0.27);
      part(p, chrome, x, 9.49, 6 + s * 2.77, 0.073, 1.06, 0.09);
      if (k % 2 === 0) part(p, steel, x, 8.29, 6, 0.37, 0.34, 5.82);
    }
    part(p, chrome, 0, 10.02, 6 + s * 2.77, 21.89, 0.098, 0.107);
    part(p, steel, s * 9, 6.95, 3.59, 0.44, 3.87, 0.55).rotation.z = -s * 0.61;
  }
  const ramp = part(p, steel, 12, 1.27, -2.5, 4, 0.42, 9.48);
  ramp.rotation.x = -0.32;
  part(p, steel, 12, 1.5, 3.5, 4, 3, 3);
  for (let k = 0; k < 12; k++)
    part(p, c, 12, 0.1 + k * 0.249, -6.8 + k * 0.75, 3.7, 0.075, 0.11);
  for (const f of facilities.filter((f) => f.zone === i)) {
    const x = f.x - d.x,
      z = f.z - d.z;
    for (const s of [-1, 1])
      part(p, c, x + s * 1.86, 1.86, z, 0.27, 3.72, 0.38, "hex");
    part(p, ink, x, 4.21, z, 5.4, 1.44, 0.5);
    sign(p, f.name, c, x, 4.21, z - 0.271, 5.3);
    part(p, light, x, 0.051, z, 3.71, 0.09, 1.08);
  }
  consoleUnit(p, 0, -9, c);
  sign(p, "SKYRAIL", gold, 7, 3.1, -4, 4.41);
  for (const [x, z] of [
    [7, -4],
    [-8, 6],
  ]) {
    part(p, chrome, x, 0.08, z, 3.6, 0.14, 3.6, "tube");
    part(p, c, x, 0.2, z, 3.07, 2, 3.07, "ring");
  }
  sign(p, "LIFT", c, -8, 2.94, 6, 3.42);
  if (i === 3) {
    for (const s of [-1, 1]) part(p, steel, s * 5, 6, -18, 1.7, 12, 2, "hex");
    part(p, chrome, 0, 11, -18, 12, 1.65, 2);
    sign(p, "IN   |   OUT", gold, 0, 10.99, -19.03, 7);
  }
  if (i === 8) {
    for (let b = 0; b < 9; b++)
      part(p, ink, 0, 14, -21 + b * 5, 46, 0.85, 0.89);
    part(p, metalRoof, 0, 15, 0, 48, 1, 48);
    for (let b = 0; b < 7; b++)
      part(p, hot, Math.sin(b) * 7, 0.08, -18 + b * 4, 1.5, 0.13, 1.5, "hex");
  }
  // Street kiosks. Faces along the avenue carry local service signs.
  if (i !== 8 && i !== 5)
    for (const side of [-1, 1]) {
      const k = group(p, side * 19, 0, -1);
      part(k, ink, 0, 1, 0, 4.8, 2, 3.3, "hex");
      part(k, c, 0, 3.67, 0, 5.7, 0.59, 4.2, "cap");
      for (const s of [-1, 1])
        part(k, chrome, s * 1.94, 1.8, 0, 0.2, 3.6, 0.23);
      sign(k, side === 1 ? "PARTS" : "CAFE", c, 0, 2.59, -1.93, 4);
    }
  merge(p);
  contact(p, "city");
  for (const [j, [x, z]] of towerSites.entries()) {
    const high = j === 4;
    const styles = [
      [bank, cell, bank, bank, citadel],
      [cell, cell, bank, cell, cell],
      [fins, lock, fins, lock, fins],
      [lock, lock, bank, lock, lock],
      [bank, lock, cell, bank, cell],
      [bank, bank, cell, bank, bank],
      [citadel, bank, bank, citadel, citadel],
      [lock, bank, fins, lock, fins],
      [fins, lock, lock, fins, lock],
    ];
    const design = styles[i][j],
      n = instantiate(design, p).root;
    const h = high
      ? [39, 25, 21, 24, 27, 32, 31, 20, 15][i]
      : [17, 21, 22, 16][j] + ((i * 7 + j * 4) % 9);
    const width = design === citadel && !high ? 0.78 : 1;
    n.position.set(x, 0, z);
    n.scaling.set(
      width,
      h / (design === citadel ? 39 : design === bank ? 16 : 15.5),
      width,
    );
    if (!high)
      n.rotation.y = i === 2 || i === 7 ? j * 1.57 : (j % 2 ? 1 : -1) * 0.24;
    if (i === 8) n.rotation.z = 0.045 * (j - 2);
  }
  for (const f of facilities.filter((f) => f.zone === i)) {
    const door = instantiate(socket, p).root;
    door.position.set(f.x - d.x, 0, f.z - d.z + 0.15);
  }
  for (const r of machinery) r.parent = p;
  p.position.set(d.x, d.y, d.z);
  return { p, machinery };
}
const metalRoof = "#42284d";
export function chamber(index: number) {
  const f = facilities[index],
    d = districts[f.zone],
    c = d.tint,
    p = group();
  deck(p, c, 28, 32);
  roomDetails(p, index);
  for (const s of [-1, 1]) {
    part(p, steel, s * 13.86, 6, 0, 0.44, 12, 32);
    part(p, steel, 0, 6, s * 15.86, 28, 12, 0.44);
    part(p, ink, s * 8.2, 5, 0, 11.55, 10, 0.61);
    for (let k = 0; k < 7; k++) {
      const z = -13 + k * 4.22;
      part(p, chrome, s * 13.32, 5, z, 0.66, 10, 0.81, "hex");
      part(p, c, s * 13.41, 5.5, z + 1.8, 0.15, 0.16, 3.1);
      part(p, ink, s * 13.45, 3, z + 1.98, 0.29, 2.82, 2.79);
      part(p, c, s * 13.22, 3, z + 1.98, 0.16, 0.25, 2.63);
      part(p, steel, s * 8.44, 10.7, z, 12, 0.57, 0.71);
    }
    for (let k = 0; k < 3; k++) {
      consoleUnit(p, s * (6.5 + k * 2.3), -12.7, c);
      part(p, ink, s * (6.5 + k * 2.3), 0.58, -13.8, 0.91, 1.2, 0.95, "cap");
    }
    for (let k = 0; k < 4; k++)
      part(p, k % 2 ? ink : c, s * 9, 1 + k * 0.73, -7, 3, 0.59, 2, "hex");
    part(p, chrome, s * 2.53, 2.31, 0, 0.44, 4.63, 0.85);
    part(p, c, s * 2.19, 2.2, 0, 0.11, 4.4, 0.96);
    part(p, steel, s * 7, 1.35, 14.44, 7, 2.7, 1.23);
  }
  part(p, ink, 0, 11.45, 0, 28, 0.4, 32);
  part(p, steel, 0, 4.81, 8.95, 22, 0.38, 5.95);
  part(p, c, 0, 4.88, 5.92, 22, 0.15, 0.18);
  part(p, steel, -10, 0.92, 12, 4, 1.84, 0.44);
  sign(p, f.name, c, 0, 5.92, -1.47, 5.1);
  for (let j = -3; j <= 3; j++) {
    part(p, ink, 0, 10.54, j * 4.27, 27, 0.83, 0.82);
    part(p, j % 2 ? c : chrome, 0, 10.02, j * 4.27, 6.12, 0.181, 0.48);
  }
  for (const s of [-1, 1]) {
    part(p, ink, 3.07 * s, 3.6, -1.31, 0.762, 7.2, 1.08, "hex");
    for (const y of [1.14, 5.94])
      part(p, chrome, 3.07 * s, y, -1.31, 0.911, 0.31, 1.21, "hex");
    for (let j = 0; j < 7; j++)
      part(
        p,
        j === index % 7 ? light : c,
        s * 3.07,
        2.71 + j * 0.27,
        -1.859,
        0.323,
        0.123,
        0.181,
      );
  }
  sign(p, f.consoleName, c, 0, 8.14, 14.98, 11);
  sign(p, "EXIT", light, 0, 3.48, -14.77, 4).rotation.y = Math.PI;
  sign(p, "LIFT", gold, -9, 3, 9, 3.3);
  part(p, chrome, -9, 0.12, 9, 3, 0.24, 3, "tube");
  consoleUnit(p, 6, 8, c);
  consoleUnit(p, 8, 14, c);
  lathe(
    p,
    chrome,
    0,
    0,
    9,
    [
      [0, 2.31],
      [0.37, 2.31],
      [0.59, 1.7],
      [0.91, 1.7],
      [1.08, 2.1],
      [1.18, 0],
    ],
    16,
  );
  merge(p);
  contact(p, "room");
  for (const side of [-1, 1])
    for (const z of [-9, -3, 3, 9]) {
      const unit = instantiate(bay, p).root;
      unit.position.set(side * 13.24, 0, z);
      unit.rotation.y = (side * Math.PI) / 2;
    }
  for (const side of [-1, 1]) {
    const machinery = instantiate(
      [
        citadel,
        cell,
        fins,
        lock,
        cell,
        bank,
        citadel,
        fins,
        lock,
        cell,
        lock,
        citadel,
      ][index],
      p,
    ).root;
    machinery.position.set(side * 10.04, 0, 4.49);
    machinery.scaling.set(0.36, [0, 6, 11].includes(index) ? 0.27 : 0.62, 0.39);
    for (const z of [-9, -3, 3, 9]) {
      const bar = part(p, steel, side * 9.3, 9.45, z, 8.51, 0.57, 0.73);
      bar.rotation.z = -side * 0.43;
    }
  }
  const core = group(p, 0, 2.75, 9);
  if ([1, 9, 11, 6, 4].includes(index)) {
    part(core, c, 0, 0, 0, 1.85, 1.85, 1.85, "orb");
    for (let k = 0; k < 3; k++)
      part(
        core,
        k === 1 ? gold : chrome,
        0,
        0,
        0,
        3.5,
        2,
        3.5,
        "ring",
      ).rotation.x = k * 0.9;
  } else
    for (let k = 0; k < 5; k++) {
      part(
        core,
        k % 2 ? c : steel,
        0,
        k * 0.49 - 1,
        0,
        3.02,
        0.41,
        2.86,
        index % 2 ? "hex" : "cap",
      ).rotation.y = k * 0.29;
    }
  const doors = [-1, 1].map((s) =>
    part(p, steel, s * 1.07, 2.3, 0, 2.1, 4.6, 0.48),
  );
  for (const [k, door] of doors.entries()) {
    const s = k ? 1 : -1;
    // Children inherit leaf scaling.
    part(door, ink, -s * 0.33, 0.02, -0.55, 0.086, 0.944, 0.16);
    part(door, chrome, s * 0.21, 0.041, -0.54, 0.053, 0.749, 0.193);
    part(door, c, -s * 0.238, 0.145, -0.55, 0.071, 0.214, 0.178);
    for (let j = 0; j < 4; j++)
      part(door, ink, 0, -0.31 + j * 0.036, -0.55, 0.42, 0.017, 0.13);
  }
  const monitor = sign(p, "ONLINE", c, 0, 3.96, 8, 3);
  return { p, core, doors, monitor };
}
