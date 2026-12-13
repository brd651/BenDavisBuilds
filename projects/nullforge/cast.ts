import {
  group,
  part,
  lathe,
  bake,
  merge,
  ink,
  chrome,
  light,
  gold,
  hot,
  steel,
  mat,
} from "./assets.ts";
import { roles } from "./scenario.ts";
export type Pose =
  | "idle"
  | "talk"
  | "jump"
  | "board"
  | "cast"
  | "heal"
  | "scan"
  | "win"
  | "loss"
  | "hurt"
  | "land";
export function hero(i: number, npc = false) {
  const root = group(),
    body = group(root),
    c = roles[i].color,
    face = ["#e29c6a", "#94e2f5", "#ffd09b", "#bd856c"][i],
    bulk = [1.17, 0.84, 1, 0.93][i];
  const head = group(body, 0, 2.43, 0);
  lathe(
    body,
    ink,
    0,
    0,
    0,
    [
      [0.94, 0.21],
      [1.09, 0.36],
      [1.44, 0.29],
      [1.83, 0.48],
      [1.98, 0.35],
      [2.03, 0.2],
    ],
    10,
    0.7,
  );
  lathe(
    body,
    c,
    0,
    0,
    0,
    [
      [1.33, 0.32],
      [1.56, 0.4],
      [1.81, 0.56 * bulk],
      [1.93, 0.5 * bulk],
      [2, 0.19],
    ],
    10,
    0.72,
  );
  part(body, chrome, 0, 1.21, 0, 0.79, 0.14, 0.54, "hex");
  part(body, gold, 0, 1.76, 0.37, 0.25, 0.25, 0.08).rotation.z = 0.785;
  part(body, ink, 0, 1.73, -0.33, 0.5, 0.58, 0.22, "hex");
  part(body, light, 0, 1.77, -0.46, 0.22, 0.22, 0.04).rotation.z = 0.785;
  part(body, ink, 0, 2, 0, 0.4, 0.31, 0.38, "tube");
  lathe(
    head,
    face,
    0,
    0,
    0.03,
    [
      [-0.37, 0.12],
      [-0.26, 0.29],
      [-0.08, 0.395],
      [0.21, 0.4],
      [0.34, 0.28],
      [0.4, 0],
    ],
    12,
    0.96,
  );
  const eyes = group(head, 0, 0.02, 0.386),
    mouth = part(head, ink, 0, -0.19, 0.35, 0.18, 0.033, 0.037);
  part(head, face, 0, -0.068, 0.41, 0.11, 0.14, 0.13, "cap");
  for (const s of [-1, 1]) {
    part(eyes, "#fff6d9", s * 0.145, 0, 0, 0.205, 0.18, 0.082, "orb");
    part(eyes, ink, s * 0.127, 0.005, 0.035, 0.092, 0.138, 0.049, "orb");
    part(eyes, chrome, s * 0.126, 0.043, 0.065, 0.036, 0.036, 0.02);
    part(head, ink, s * 0.15, 0.147, 0.367, 0.235, 0.043, 0.068).rotation.z =
      s * (i === 2 ? -0.11 : 0.22);
    part(head, ink, s * 0.375, 0, 0, 0.13, 0.33, 0.24, "orb");
    part(head, c, s * 0.41, 0, 0, 0.113, 0.21, 0.19, "orb");
  }
  lathe(
    head,
    i === 2 ? gold : ink,
    0,
    0,
    -0.026,
    [
      [0.174, 0.432],
      [0.29, 0.451],
      [0.42, 0.34],
      [0.499, 0.12],
      [0.5, 0],
    ],
    12,
  );
  if (i === 0) {
    part(head, c, 0, 0.26, -0.05, 0.87, 0.49, 0.84, "orb");
    part(head, chrome, 0, 0.43, -0.11, 0.17, 0.34, 0.85);
    part(head, gold, 0, 0.199, 0.399, 0.48, 0.073, 0.1);
  } else if (i === 1) {
    for (let j = -2; j <= 2; j++)
      part(
        head,
        c,
        j * 0.144,
        0.37,
        -0.33,
        0.25,
        0.86,
        0.3,
        "cone",
      ).rotation.x = -1.08;
    part(head, ink, 0, 0.06, -0.48, 0.42, 0.9, 0.51, "cap").rotation.x = 0.5;
  } else if (i === 2) {
    for (const s of [-1, 1]) {
      part(head, ink, s * 0.187, 0.274, 0.349, 0.36, 0.28, 0.18, "orb");
      part(head, light, s * 0.187, 0.274, 0.413, 0.25, 0.19, 0.13, "orb");
      part(body, steel, s * 0.28, 1.75, -0.44, 0.21, 0.82, 0.25, "tube");
    }
  } else {
    part(head, gold, 0, 0.6, 0, 1.05, 1, 1.05, "ring");
    lathe(
      body,
      c,
      0,
      0,
      0,
      [
        [0.68, 0.57],
        [0.74, 0.56],
        [1.18, 0.37],
      ],
      9,
      0.79,
    );
  }
  const limbs = [-1, 1].map((s) => {
    const arm = group(body, s * 0.565 * bulk, 1.84, 0),
      elbow = group(arm, 0, -0.45, 0),
      hip = group(body, s * 0.213, 1.07),
      knee = group(hip, 0, -0.47, 0);
    part(arm, ink, 0, -0.23, 0, 0.267, 0.5, 0.27, "cap");
    part(
      arm,
      i === 0 ? chrome : c,
      0,
      0,
      0,
      i === 0 ? 0.56 : 0.4,
      0.42,
      0.47,
      "orb",
    );
    part(elbow, ink, 0, 0, 0, 0.288, 0.285, 0.28, "orb");
    part(elbow, i === 1 ? ink : chrome, 0, -0.24, 0, 0.34, 0.393, 0.344, "cap");
    part(elbow, c, 0, -0.383, 0, 0.35, 0.098, 0.35, "tube");
    part(elbow, ink, 0, -0.53, 0.045, 0.267, 0.285, 0.3, "orb");
    part(elbow, face, -s * 0.115, -0.49, 0.138, 0.117, 0.18, 0.114, "orb");
    part(hip, ink, 0, -0.235, 0, 0.345, 0.53, 0.359, "tube");
    part(knee, steel, 0, 0, 0, 0.35, 0.325, 0.356, "orb");
    part(knee, c, 0, -0.254, 0, 0.375, 0.407, 0.39, "cap");
    part(knee, ink, 0, -0.476, 0.078, 0.408, 0.262, 0.632, "box");
    part(knee, chrome, 0, -0.554, 0.087, 0.414, 0.077, 0.644);
    if (i === 0 && s === -1)
      part(elbow, c, -0.18, -0.24, 0, 0.73, 0.105, 0.73, "hex").rotation.z =
        1.57;
    if (i === 3)
      part(
        body,
        chrome,
        s * 0.41,
        1.85,
        -0.32,
        0.179,
        0.86,
        0.18,
        "cone",
      ).rotation.z = -s * 0.47;
    if (i === 1)
      part(
        knee,
        gold,
        s * 0.2,
        -0.26,
        -0.18,
        0.11,
        0.35,
        0.245,
        "cone",
      ).rotation.x = -0.6;
    if (i === 2 && s === 1)
      part(elbow, gold, 0.16, -0.23, 0.05, 0.19, 0.51, 0.24, "hex");
    bake(elbow);
    bake(knee);
    bake(arm);
    return { s, arm, elbow, hip, knee };
  });
  bake(head, [mouth]);
  bake(eyes);
  bake(body);
  let phase = 0,
    blend = 0,
    prev = 0;
  return {
    root,
    animate(t: number, dt: number, v: number, pose: Pose = "idle") {
      blend += (Math.min(1, v / 8) - blend) * Math.min(1, dt * 10);
      phase += dt * (3 + blend * 9);
      const turn = root.rotation.y - prev;
      prev = root.rotation.y;
      const bob = Math.abs(Math.sin(phase)) * blend,
        leap = pose === "jump" || pose === "board",
        cast = ["cast", "heal", "scan", "win"].includes(pose);
      body.position.y =
        0.028 * Math.sin(t * 2.7) +
        bob * 0.096 -
        (pose === "land" ? 0.18 : leap ? 0.15 : 0);
      body.rotation.x =
        pose === "loss" ? 0.59 : pose === "hurt" ? -0.39 : blend * 0.19;
      body.rotation.z =
        pose === "board" ? 0.23 : Math.cos(phase) * blend * 0.047;
      head.rotation.y =
        Math.sin(t * 1.8) * 0.15 + Math.min(0.3, Math.max(-0.3, turn));
      eyes.scaling.y = (t + i * 0.2) % 3.7 < 0.133 ? 0.075 : 1;
      mouth.scaling.y =
        pose === "talk" ? 0.03 + 0.09 * Math.abs(Math.sin(t * 13)) : 0.033;
      for (const { s, arm, elbow, hip, knee } of limbs) {
        const step = Math.sin(phase) * s * blend,
          lerp = Math.min(1, dt * 15);
        hip.rotation.x = leap ? s * 0.47 - 0.42 : step - 0.16 * blend;
        knee.rotation.x = leap
          ? 0.8
          : Math.max(0, -s * Math.cos(phase)) * blend * 1.31;
        const angle = cast
          ? pose === "win"
            ? 2.72
            : pose === "scan"
              ? 1.18 + s * 0.23
              : 1.36 + Math.sin(t * 12) * 0.25
          : leap
            ? 0.24
            : pose === "talk" && s === 1
              ? 0.78
              : -step;
        arm.rotation.x += (angle - arm.rotation.x) * lerp;
        arm.rotation.z =
          s *
          (leap ? 1.18 : pose === "win" ? 0.58 : 0.16 + (i === 0 ? 0.14 : 0));
        elbow.rotation.x = 0.24 + blend * 0.74 + (pose === "heal" ? 0.64 : 0);
      }
    },
  };
}
export function bot(kind: string, i = 0) {
  const root = group(),
    blade = group(root),
    boss = kind === "boss",
    c = boss
      ? ["#d84ddb", "#fe5d42", "#ffcc65", "#976af4", "#25cfad"][i]
      : kind === "civil"
        ? light
        : hot;
  const shell = lathe(
    root,
    c,
    0,
    0,
    0,
    [
      [-0.65, 0],
      [-0.5, 0.42],
      [-0.15, 0.58],
      [0.32, 0.53],
      [0.56, 0.29],
      [0.57, 0],
    ],
    9,
  );
  part(root, ink, 0, 0.113, -0.27, 1.12, 0.39, 0.88, "orb");
  for (const s of [-1, 1]) {
    part(root, gold, s * 0.207, 0.13, -0.667, 0.244, 0.082, 0.044).rotation.z =
      s * 0.26;
    if (boss && i === 0) {
      part(
        root,
        chrome,
        s * 0.86,
        0.08,
        0,
        0.27,
        0.89,
        0.33,
        "hex",
      ).rotation.z = -s * 1.01;
      part(root, c, s * 1.29, 0.43, 0, 0.47, 0.46, 0.49, "orb");
      if (!i)
        for (let j = 0; j < 3; j++)
          part(root, gold, s * (1.14 + 0.15 * j), -0.68, 0, 0.022, 2.2, 0.022);
      part(root, c, s * 0.46, 0.77, 0, 0.36, 1.14, 0.4, "cone").rotation.z =
        -s * 0.43;
    } else if (boss) continue;
    else if (kind === "crawler")
      for (let j = -1; j <= 1; j++)
        part(
          blade,
          ink,
          s * 0.69,
          -0.31,
          j * 0.41,
          0.19,
          1.34,
          0.19,
          "cap",
        ).rotation.z = s * 0.97;
    else if (kind === "drone" || kind === "civil")
      part(blade, chrome, s * 0.69, 0.04, 0, 0.64, 1.8, 0.64, "ring");
    else if (kind === "spy" || kind === "agent")
      part(
        root,
        chrome,
        s * 0.45,
        0.5,
        0,
        0.24,
        0.87,
        0.29,
        "cone",
      ).rotation.z = -s * 0.52;
    else part(root, steel, s * 0.57, -0.3, 0, 0.43, 0.76, 0.41, "hex");
  }
  if (kind === "guard") part(root, steel, 0, 0.46, 0, 1.38, 0.24, 1.26, "hex");
  if (kind === "leech")
    for (let j = 0; j < 5; j++)
      part(
        blade,
        c,
        0,
        0,
        0.54 + j * 0.34,
        0.59 - j * 0.09,
        0.6 - j * 0.09,
        0.48,
        "orb",
      );
  if (boss && i === 0) {
    lathe(
      root,
      ink,
      0,
      0,
      0,
      [
        [-1.7, 0.84],
        [-1.6, 0.83],
        [-0.94, 0.38],
        [-0.59, 0.79],
        [-0.42, 0.43],
      ],
      8,
    );
    part(root, c, 0, -0.81, -0.54, 0.53, 0.53, 0.19).rotation.z = 0.78;
    for (let j = 0; j < 8; j++) {
      part(
        root,
        hot,
        0,
        1.03 - j * 0.051,
        0,
        1.47 + j * 0.09,
        0.55,
        1.5,
        "ring",
      );
    }
  } else if (boss && i === 1) {
    // Foundry slag, crushing pincers and a rotary lock.
    part(root, ink, 0, -0.82, 0, 1.92, 1.28, 1.32, "orb");
    part(root, steel, 0, -0.85, -0.63, 0.94, 0.28, 0.94, "hex").rotation.x =
      Math.PI / 2;
    part(root, gold, 0, -0.83, -0.79, 0.27, 0.48, 0.12, "cap");
    for (const side of [-1, 1]) {
      part(root, c, side * 1.02, -0.43, 0, 0.94, 0.88, 1.25, "hex");
      for (const dir of [-1, 1]) {
        part(
          root,
          chrome,
          side * 1.16 + dir * 0.23,
          -1.02,
          -0.19,
          0.4,
          0.77,
          0.55,
          "cone",
        ).rotation.z = Math.PI - dir * 0.24;
      }
    }
    for (let j = 0; j < 7; j++) {
      const a = (j - 3) * 0.45;
      part(
        root,
        c,
        Math.sin(a) * 0.92,
        Math.cos(a) * 0.92,
        0.26,
        0.39,
        1.07,
        0.41,
        "cone",
      ).rotation.z = -a;
    }
  } else if (boss && i === 2) {
    // Borrowed uniform and a pair of floating duplicate faces.
    lathe(
      root,
      steel,
      0,
      0,
      0,
      [
        [-1.66, 0.36],
        [-1.52, 0.52],
        [-0.84, 0.5],
        [-0.61, 0.86],
        [-0.43, 0.24],
      ],
      8,
    );
    part(root, ink, 0, 0.58, 0, 1.68, 0.11, 1.6, "tube");
    part(root, ink, 0, 0.88, 0, 1.08, 0.58, 1.08, "cap");
    part(root, gold, 0, 0.72, 0, 1.04, 0.1, 1.04, "tube");
    for (const side of [-1, 1]) {
      part(
        root,
        chrome,
        side * 0.31,
        -0.84,
        -0.52,
        0.17,
        0.77,
        0.16,
      ).rotation.z = -side * 0.63;
      part(root, gold, side * 1.04, -0.31, 0.09, 0.84, 1.05, 0.59, "orb");
      part(root, ink, side * 1.04, -0.24, -0.15, 0.7, 0.32, 0.17, "orb");
      for (const dx of [-0.14, 0.14])
        part(
          root,
          light,
          side * 1.04 + dx,
          -0.23,
          -0.24,
          0.09,
          0.14,
          0.06,
          "orb",
        );
    }
  } else if (boss && i === 3) {
    // A segmented hive with swept wings and orbiting scouts.
    for (let j = 0; j < 5; j++)
      part(
        root,
        j % 2 ? gold : ink,
        0,
        -0.55 - j * 0.23,
        0.1 + j * 0.11,
        1.26 - j * 0.19,
        0.37,
        1.18 - j * 0.16,
        "hex",
      );
    for (const side of [-1, 1]) {
      for (const h of [-1, 1])
        part(
          root,
          h === 1 ? chrome : c,
          side * 1.02,
          -0.25 + h * 0.51,
          0.26,
          0.61,
          1.62,
          0.23,
          "orb",
        ).rotation.z = -side * h * 1.03;
      part(
        root,
        ink,
        side * 0.31,
        0.76,
        0,
        0.083,
        0.81,
        0.08,
        "tube",
      ).rotation.z = -side * 0.49;
      part(root, gold, side * 0.51, 1.13, 0, 0.24, 0.24, 0.24, "orb");
    }
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3,
        x = Math.sin(a) * 1.72,
        z = Math.cos(a) * 1.72;
      part(blade, ink, x, -1.19, z, 0.43, 0.38, 0.43, "orb");
      part(blade, gold, x, -1.16, z, 0.48, 0.11, 0.48, "hex");
    }
  } else if (boss) {
    // A portable vault with a glass spindle and grasping tentacles.
    part(root, chrome, 0, 0.59, 0, 1.19, 0.16, 1.2, "hex");
    part(root, c, 0, 0.82, 0, 0.92, 0.93, 0.88, "orb");
    part(root, ink, 0, -0.63, 0, 1.73, 0.43, 1.65, "hex");
    part(root, gold, 0, -0.68, 0, 1.87, 0.09, 1.8, "hex");
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      for (let k = 0; k < 5; k++) {
        const r = 0.81 + 0.15 * Math.sin(k * 1.1);
        part(
          root,
          k === 4 ? gold : k % 2 ? steel : c,
          r * Math.sin(a + k * 0.15),
          -0.86 - k * 0.19,
          r * Math.cos(a + k * 0.15),
          0.3,
          0.33,
          0.32,
          "orb",
        );
      }
    }
    for (const side of [-1, 1]) {
      part(
        root,
        steel,
        side * 1.02,
        -0.21,
        0,
        0.25,
        1.04,
        0.25,
        "tube",
      ).rotation.z = -side * 0.74;
      part(root, gold, side * 1.35, 0.33, 0, 0.5, 0.74, 0.52, "hex");
      part(root, light, side * 1.35, 0.32, -0.24, 0.21, 0.38, 0.12);
    }
  }
  bake(blade);
  bake(root, [shell]);
  root.scaling.setAll(boss ? 1.76 : kind === "drone" ? 0.61 : 0.81);
  return { root, shell, blade };
}
