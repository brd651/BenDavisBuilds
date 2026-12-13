import { group, part, light, steel, hot, ink } from "./assets.ts";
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
  | "land"
  | "dodge";
import vela from "./meshes/vela.glb";
import kit from "./meshes/kit.glb";
import sol from "./meshes/sol.glb";
import res0 from "./meshes/resident0.glb";
import res1 from "./meshes/resident1.glb";
import res2 from "./meshes/resident2.glb";
import res3 from "./meshes/resident3.glb";
import { contact } from "./atmosphere.ts";
import rook from "./meshes/rook.glb";
import { instantiate } from "./workshop.ts";
import { Quaternion } from "@babylonjs/core/Maths/math.vector";
export function hero(i: number, npc = false) {
  const {
    root: rig,
    bones,
    rest,
    clips,
  } = instantiate((npc ? [res0, res1, res2, res3] : [rook, vela, kit, sol])[i]);
  const root = group();
  rig.parent = root;
  rig.scaling.set([1, 1.06, 0.89, 0.94][i], [1, 1.065, 0.96, 1.021][i], 1);
  if (npc) contact(root, "feet");
  let phase = 0,
    blend = 0,
    prev = 0;
  function tilt(name: string, x: number, y: number, z: number, f: number) {
    const b = bones[name];
    b.rotationQuaternion = Quaternion.Slerp(
      b.rotationQuaternion,
      Quaternion.RotationYawPitchRoll(y, x, z),
      f,
    );
  }
  return {
    root,
    animate(t: number, dt: number, v: number, pose: Pose = "idle") {
      if (dt <= 0) return;
      const mix = Math.min(1, dt * 13),
        wave = Math.sin(t * 2.48 + i),
        turn = Math.atan2(
          Math.sin(root.rotation.y - prev),
          Math.cos(root.rotation.y - prev),
        );
      prev = root.rotation.y;
      const leap = pose === "board" || pose === "jump",
        land = pose === "land",
        talk = pose === "talk",
        loss = pose === "loss",
        win = pose === "win",
        hurt = pose === "hurt";
      const run = v > 6 ? "sprint" : v > 3.2 ? "run" : "walk";
      blend += (Math.min(1, v / 3) * (leap ? 0 : 1) - blend) * mix;
      phase =
        (phase +
          (dt * v) / (run === "sprint" ? 4.25 : run === "run" ? 3.42 : 2.47)) %
        1;
      function step(name: string) {
        const a = clips[run][name],
          u = phase * (a.length - 1),
          k = Math.floor(u);
        return (a[k] + (a[k + 1] - a[k]) * (u - k)) * blend;
      }
      const stride = Math.cos(phase * 2 * Math.PI) * blend;
      const dodge = pose === "dodge";
      if (bones.boom)
        tilt(
          "boom",
          0.27 * Math.sin(t * 2.1),
          0.26 * Math.sin(t),
          pose === "heal" ? -0.71 : 0.057,
          mix,
        );
      if (bones.tail1)
        for (const s of [-1, 1])
          tilt(
            "tail" + s,
            0.18 * wave + blend * 0.43,
            0.05 * s * wave,
            s * 0.106 * stride,
            mix,
          );
      const curl = dodge
        ? 0.71
        : loss
          ? 0.54
          : hurt
            ? -0.38
            : pose === "heal"
              ? 0.36
              : leap
                ? 0.22
                : blend * 0.2;
      bones.root.position.y +=
        ((dodge
          ? -0.29
          : land
            ? -0.19
            : leap
              ? -0.12
              : loss
                ? -0.14
                : -0.062 * stride * stride) -
          bones.root.position.y) *
        mix;
      tilt("pelvis", 0, 0.096 * stride, 0.044 * stride + 0.015 * wave, mix);
      tilt(
        "chest",
        curl + 0.018 * wave,
        -0.23 * stride + (talk ? 0.26 : 0),
        dodge ? -0.68 : pose === "board" ? 0.21 : -0.036 * wave - 0.06 * stride,
        mix,
      );
      tilt(
        "head",
        loss ? 0.54 : win ? -0.23 : -0.48 * curl + 0.038 * wave,
        0.1 * Math.sin(t * 1.45 + i) + Math.max(-0.35, Math.min(0.35, turn)),
        -0.035 * wave,
        mix,
      );
      tilt(
        "jaw",
        talk
          ? Math.abs(Math.sin(t * 12)) * 0.128
          : hurt
            ? 0.17
            : win
              ? 0.081
              : 0,
        0,
        0,
        mix,
      );
      const blink = (t + i * 0.24) % 3.83 < 0.13;
      for (const s of [-1, 1]) {
        const knee = dodge ? 1.29 : leap ? 0.88 : land ? 0.66 : loss ? 0.53 : 0;
        tilt(
          "thigh" + s,
          leap ? s * 0.42 - 0.57 : step("thigh" + s) - 0.5 * knee,
          0,
          -s * 0.022,
          mix,
        );
        tilt("knee" + s, step("knee" + s) + knee, 0, 0, mix);
        tilt("ankle" + s, step("ankle" + s) - knee * 0.51, 0, 0, mix);
        const cast = pose === "cast" || pose === "scan" || pose === "heal";
        const reach = cast
          ? pose === "scan" && s < 0
            ? -0.33
            : -1.15 + wave * 0.12
          : talk && s === 1
            ? -0.49
            : win
              ? -2.29
              : step("arm" + s);
        tilt(
          "arm" + s,
          reach + 0.065,
          s * (cast ? -0.21 : 0),
          s *
            (leap
              ? 0.99
              : win
                ? 0.89
                : [0.11, 0.2, 0.08, 0.06][i] + 0.026 * wave),
          mix,
        );
        tilt(
          "fore" + s,
          cast
            ? -0.57
            : talk && s === 1
              ? -0.96 - 0.29 * wave
              : step("fore" + s) - 0.12,
          0,
          0,
          mix,
        );
        tilt("hand" + s, cast ? -0.42 : 0, 0, s * 0.075 * wave, mix);
        for (const b of ["lid", "pupil"])
          bones[b + s].scaling.y = blink ? 0.09 : hurt ? 1.27 : cast ? 0.72 : 1;
        bones["pupil" + s].position.x =
          rest["pupil" + s].x + 0.006 * Math.sin(1.77 * t);
        bones["brow" + s].position.y =
          rest["brow" + s].y +
          (hurt || win ? 0.016 : cast ? -0.009 : 0.002 * wave);
        tilt(
          "brow" + s,
          0,
          0,
          s * (cast ? 0.26 : loss ? -0.27 : talk ? 0.14 * wave : 0),
          mix,
        );
      }
    },
  };
}
import porter from "./meshes/porter.glb";
import optic from "./meshes/optic.glb";
import marshal from "./meshes/marshal.glb";
import parasite from "./meshes/parasite.glb";
import slag from "./meshes/slag.glb";
import herald from "./meshes/herald.glb";
import queen from "./meshes/queen.glb";
import vault from "./meshes/vault.glb";
import patrol from "./meshes/patrol.glb";
import freight from "./meshes/freight.glb";
export function bot(kind: string, i = 0) {
  const boss = kind === "boss",
    civil = kind === "civil";
  const root = group();
  const asset = boss
    ? [marshal, slag, herald, queen, vault][i]
    : civil
      ? [porter, freight, porter, patrol, optic, freight, patrol][i]
      : kind === "guard"
        ? porter
        : kind === "drone"
          ? patrol
          : kind === "agent"
            ? res1
            : kind === "spy"
              ? res3
              : parasite;
  const { root: body, bones } = instantiate(asset, root);
  const disguise = boss && i === 2 ? instantiate(res3, root).root : undefined;
  const pilot = asset === res1 || asset === res3;
  if (pilot || disguise) {
    const suit = disguise ?? body;
    suit.rotation.y = Math.PI;
    suit.position.y = disguise ? -2.21 : -1.44;
    suit.scaling.setAll(disguise ? 1.19 : 0.91);
  }
  if (civil && asset === freight) body.scaling.setAll(0.52);
  if (civil && i === 4) body.scaling.setAll(1.5);
  if (kind === "leech") body.scaling.set(0.68, 1.31, 0.68);
  if (kind === "crawler") body.scaling.set(1.26, 0.62, 1.26);
  const blade = asset === porter ? instantiate(optic, body).root : group(body);
  const shell = part(
    blade,
    light,
    0,
    asset === porter ? 0.401 : pilot ? 0.36 : boss ? 0.02 : 0.09,
    asset === porter ? -0.53 : boss ? -0.24 : pilot ? 0.28 : -0.453,
    asset === porter ? 0.092 : boss ? 0.062 : 0.302,
    0.063,
    0.044,
    "orb",
  );
  const scouts =
    boss && i === 3
      ? Array.from({ length: 7 }, () => instantiate(parasite, body).root)
      : [];
  const filament =
    boss && !i
      ? [-1, 1].map(() =>
          part(root, "#ef9c55", 0, 0, 0, 0.009, 1, 0.009, "tube"),
        )
      : [];
  if (kind === "leech")
    for (let k = 0; k < 6; k++)
      part(
        blade,
        k % 2 ? hot : ink,
        0,
        0.04,
        k * 0.247,
        0.47 - k * 0.053,
        0.36,
        0.32,
        "hex",
      );
  if (kind === "guard")
    for (const s of [-1, 1])
      part(body, steel, s * 0.531, 0.095, 0.012, 0.36, 0.96, 0.48, "cap");
  function motion(t: number, reveal = false) {
    if (civil) {
      blade.rotation.y = 0.62 * Math.sin(t * 1.14);
      blade.rotation.x = 0.12 * Math.cos(t * 3);
      if (asset === freight || asset === patrol)
        body.rotation.z = 0.13 * Math.cos(t * 2);
      return;
    }
    if (!boss) {
      if (kind === "spy" || kind === "agent")
        body.rotation.z = 0.055 * Math.sin(3 * t);
      return;
    }
    if (disguise) {
      const mix = reveal
        ? 1
        : Math.max(0, Math.min(1, (Math.sin(t * 0.97) - 0.15) * 6));
      body.scaling.setAll(Math.max(0.001, mix));
      disguise.scaling.setAll(Math.max(0.001, (1 - mix) * 1.19));
      disguise.setEnabled(mix < 1);
      body.setEnabled(mix > 0);
    }
    if (i === 1) body.rotation.z = 0.133 * Math.sin(t * 1.56);
    if (i === 4) body.rotation.y = 0.31 * Math.sin(t);
    scouts.forEach((a, k) => {
      const u = (k * 6.283) / 7 + t * (0.8 + k * 0.038);
      a.position.set(
        Math.cos(u) * 1.38,
        Math.sin(u * 2 + k) * 0.74 - 0.62,
        Math.sin(u) * 1.22,
      );
      a.rotation.y = -u;
      a.scaling.setAll(0.22);
    });
    if (i !== 0) return;
    filament.forEach((node, j) => {
      node.position.set(
        (j ? 1 : -1) * (0.97 + 0.1 * Math.sin(t)),
        -1.82,
        -0.73,
      );
      node.scaling.y = 2.27;
      node.rotation.z = 0.09 * Math.sin(t * 3 + j);
    });
    const angle = (name: string, x: number, y: number, z: number) =>
      (bones[name].rotationQuaternion = Quaternion.RotationYawPitchRoll(
        y,
        x,
        z,
      ));
    angle("yoke", 0.03, 0.081 * Math.sin(t), 0.068 * Math.cos(t));
    angle("mask", 0.12 * Math.sin(t), 0.19 * Math.cos(t * 0.8), -0.15);
    for (const s of [-1, 1]) {
      angle(
        "cable" + s,
        0.33 * Math.sin(t * 1.8 + s),
        0.2 * Math.cos(t + s),
        s * 0.21 * Math.sin(t * 1.4),
      );
      angle(
        "palm" + s,
        0.34 * Math.cos(t * 2.4 + s),
        0.26 * Math.sin(t * 2 + s),
        0.17,
      );
    }
  }
  return { root, shell, blade, motion };
}
