import {
  group,
  part,
  sign,
  steel,
  ink,
  chrome,
  gold,
  light,
  hot,
  lathe,
  type Node3,
} from "./assets.ts";
import { districts, facilities } from "./scenario.ts";
export function neighborhood(p: Node3, i: number) {
  const d = districts[i],
    c = d.tint;
  for (const side of [-1, 1]) {
    const n = group(p, side * 15, 0, 0);
    switch (i) {
      case 0:
        for (const z of [-8, 8]) {
          const mast = group(n, -side * 5, 0, z);
          part(mast, chrome, 0, 5, 0, 0.29, 10, 0.29, "tube");
          part(mast, ink, 0, 7, 0, 1.9, 5.6, 0.17);
          part(mast, c, 0, 5, 0, 1.94, 0.24, 0.2);
          part(mast, gold, 0, 7.55, 0, 1.17, 1.17, 0.21).rotation.z = 0.78;
        }
        break;
      case 1:
        for (let k = 0; k < 5; k++) {
          const z = -7 + k * 3.4;
          part(n, ink, 0, 5, z, 2.1, 0.52, 2.12, "tube");
          part(n, k % 2 ? c : light, 0, 6.15, z, 1.23, 1.85, 1.23, "orb");
          part(n, chrome, 0, 7.2, z, 2.2, 0.21, 2.2, "tube");
        }
        part(n, chrome, 0, 4.43, 0, 3, 0.62, 18);
        break;
      case 2:
      case 7:
        for (let k = 0; k < 3; k++) {
          const x = side * (k * 1.7 - 2);
          part(
            n,
            i === 2 ? "#a44425" : steel,
            x,
            7 + k * 1.5,
            0,
            1.45,
            24,
            1.45,
            "tube",
          ).rotation.x = 1.57;
          for (let j = -2; j <= 2; j++)
            part(
              n,
              chrome,
              x,
              7 + k * 1.5,
              j * 4,
              1.67,
              0.28,
              1.67,
              "tube",
            ).rotation.x = 1.57;
        }
        part(n, steel, 0, 14, 0, 3, 1, 24);
        for (let j = -3; j <= 3; j++)
          part(n, gold, 0, 14.5, j * 3, 0.37, 2.97, 0.42).rotation.x =
            j % 2 ? 0.8 : -0.8;
        if (i === 7)
          for (let k = 0; k < 6; k++)
            part(
              n,
              light,
              -side * 2,
              4,
              -7 + 2.5 * k,
              1.6,
              1.6,
              1.6,
              "hex",
            ).rotation.z = 0.77;
        break;
      case 3:
        for (const z of [-7, 0, 7]) {
          const hoop = part(n, c, -side * 6, 3.1, z, 6, 5, 6, "ring");
          hoop.rotation.x = 1.57;
          for (const s of [-1, 1])
            part(n, chrome, -side * 6 + s * 2.97, 1.5, z, 0.37, 3, 0.39);
        }
        break;
      case 4:
      case 6:
        for (let k = 0; k < 4; k++) {
          const z = -8 + k * 5;
          lathe(
            n,
            i === 6 ? "#dcc096" : steel,
            -side * 4,
            0,
            z,
            [
              [0, 0.95],
              [0.68, 0.91],
              [1, 0.57],
              [8, 0.57],
              [8.48, 0.97],
              [8.81, 0.98],
              [8.82, 0],
            ],
            8,
          );
          if (i === 4) part(n, c, -side * 4, 10, z, 1.72, 1.72, 1.72, "orb");
        }
        part(n, i === 6 ? gold : c, -side * 4, 9, 0, 2.8, 0.52, 20);
        if (i === 6)
          for (const z of [-6, 3])
            part(n, gold, -side * 4, 6, z, 4, 5, 4, "ring").rotation.z = 1.57;
        break;
      case 5:
        for (let j = 0; j < 4; j++) {
          const z = -8 + j * 5;
          part(n, "#284777", 0, 6, z, 5, 8, 4.86);
          for (let k = 0; k < 4; k++) {
            part(n, chrome, 0, 3.14 + k * 1.74, z, 5.5, 0.17, 4.98);
            part(
              n,
              (j + k) % 3 ? c : gold,
              -side * 2.55,
              3.99 + k * 1.74,
              z,
              0.13,
              0.87,
              3.84,
            );
          }
          part(n, chrome, 0, 10, z, 5.6, 0.37, 5.2);
        }
        sign(n, side > 0 ? "MARKET" : "TRANSIT", c, -side * 3, 4, -9.4, 5);
        break;
      case 8:
        for (let j = 0; j < 7; j++) {
          const arch = group(n, -side * 5, 0, -19 + j * 6);
          part(arch, steel, 0, 6.8, 0, 1, 15, 1, "hex").rotation.z =
            side * 0.45;
          part(arch, ink, -side * 4, 12, 0, 9, 1.32, 1.67).rotation.z =
            side * 0.24;
          part(arch, hot, -side * 2, 10, 0, 1.3, 1.4, 1.2, "hex");
        }
    }
  }
}
export function roomDetails(p: Node3, index: number) {
  const f = facilities[index],
    c = districts[f.zone].tint;
  for (const side of [-1, 1]) {
    const n = group(p, side * 7.72, 0, -0.59);
    n.scaling.set(0.82, 0.64, 0.93);
    n.position.y = 1.45;
    const bridge = group(p, side * 7.8, 0, -2.25);
    part(bridge, ink, 0, 1.1, 0, 7.62, 2.2, 2.8, "hex");
    part(bridge, chrome, 0, 2, 0, 7.94, 0.21, 2.98, "hex");
    for (let j = -1; j <= 1; j++) {
      const k = group(bridge, j * 2.4, 2.36, 0.17);
      k.rotation.x = 0.35;
      part(k, steel, 0, 0, 0, 2.13, 1.15, 0.36);
      part(k, ink, 0, 0, -0.184, 1.97, 0.97, 0.075);
      for (let a = 0; a < 5; a++)
        part(
          k,
          a % 3 ? c : light,
          -0.35 + a * 0.14,
          0.32 - a * 0.154,
          -0.25,
          0.63 + 0.14 * a,
          0.064,
          0.038,
        );
      for (let a = 0; a < 6; a++)
        part(
          k,
          a % 3 ? chrome : gold,
          -0.72 + a * 0.26,
          -0.66,
          -0.59,
          0.18,
          0.085,
          0.22,
        );
    }
    for (const s of [-1, 1]) {
      const x = side * 7.8 + s * 3.28;
      part(p, ink, x, 0.63, -4.48, 0.63, 1.26, 0.63, "tube");
      part(p, steel, x, 1.24, -4.48, 1.33, 0.38, 1.11, "hex");
      part(p, steel, x, 1.76, -4.93, 1.28, 1.16, 0.29).rotation.x = -0.16;
    }
    for (let j = 0; j < 3; j++) {
      const rail = part(
        p,
        j === 1 ? gold : steel,
        side * (3.64 + j * 0.48),
        9.61,
        -7,
        0.38,
        15,
        0.38,
        "tube",
      );
      rail.rotation.x = 1.57;
      part(
        p,
        chrome,
        side * (3.64 + j * 0.48),
        8.67,
        -1,
        0.42,
        2.36,
        0.42,
        "tube",
      );
    }
    part(n, steel, 0, 4.34, -0.05, 9.52, 7.8, 0.38);
    part(n, ink, 0, 4.32, -0.38, 8.92, 6.89, 0.33);
    for (const k of [-1, 1])
      part(n, c, k * 4.28, 4.13, -0.66, 0.082, 6.31, 0.11);
    sign(
      n,
      (side === -1 ? f.person.toUpperCase() : f.consoleName) +
        "  /  " +
        String(index + 1).padStart(2, "0"),
      c,
      0,
      6.94,
      -0.66,
      7.4,
    );
    for (let j = 0; j < 6; j++) {
      const x = -3.21 + j * 1.28;
      part(n, chrome, x, 1.26, -0.71, 0.85, 0.21, 0.18);
      if ([1, 9, 10].includes(index)) {
        part(n, steel, x, 3.83, -0.79, 0.066, 3.94, 0.12);
        const y = 3.73 + Math.sin(j * 2 + index) * 1.14;
        part(n, j % 2 ? light : c, x, y, -0.89, 0.65, 0.65, 0.65, "orb");
        if (j < 5) {
          const delta = 3.73 + Math.sin((j + 1) * 2 + index) * 1.14 - y;
          part(
            n,
            chrome,
            x + 0.64,
            y + delta / 2,
            -0.86,
            Math.hypot(delta, 1.28),
            0.078,
            0.09,
          ).rotation.z = Math.atan2(delta, 1.28);
        }
      } else if (index === 6 || index === 11) {
        if (j === 2)
          for (let k = 0; k < 3; k++)
            part(
              n,
              k === 1 ? chrome : gold,
              0,
              3.81,
              -0.87,
              3 + k * 0.65,
              3,
              3 + k * 0.65,
              "ring",
            ).rotation.x = 1.57;
      } else if (index === 2 || index === 7 || index === 8) {
        part(n, j % 2 ? steel : c, x, 3.78, -0.92, 0.89, 3.9, 0.85, "tube");
        for (const y of [2, 4, 5.5])
          part(n, chrome, x, y, -0.92, 1.02, 0.17, 1.02, "tube");
      } else {
        for (let k = 0; k < 7; k++)
          part(
            n,
            k + j < ((index + 2) % 7) + 4 ? c : steel,
            x,
            2.1 + k * 0.52,
            -0.76,
            0.94,
            0.32,
            0.16,
          );
      }
    }
    part(p, steel, side * 3.28, 1.2, 8, 0.39, 2.4, 0.44, "tube");
    part(p, c, side * 3.28, 2.59, 8, 0.71, 0.71, 0.71, "orb");
    for (const z of [-12, -6, -2, 4, 10])
      part(p, c, side * 3.28, 0.03, z, 0.085, 0.04, 4.18);
  }
}
