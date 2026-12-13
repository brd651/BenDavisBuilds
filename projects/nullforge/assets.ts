import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { roles } from "./scenario.ts";
export { Mesh };
export const ink = "#192449",
  steel = "#526590",
  chrome = "#b8cff4",
  light = "#82ffff",
  hot = "#ff447a",
  gold = "#ffbc49";
export function group(p: TransformNode | null = null, x = 0, y = 0, z = 0) {
  const n = new TransformNode("joint");
  n.parent = p;
  n.position.set(x, y, z);
  return n;
}
export type Node3 = TransformNode;
const materials = new Map<string, StandardMaterial>();
export function mat(c: string) {
  let m = materials.get(c);
  if (!m) {
    m = new StandardMaterial(c);
    const color = Color3.FromHexString(c);
    m.diffuseColor = color;
    m.specularColor = new Color3(0.39, 0.42, 0.48);
    m.specularPower = 32;
    m.emissiveColor = color.scale(
      [steel, ink, chrome].includes(c) ? 0.14 : 0.64,
    );
    materials.set(c, m);
  }
  return m;
}
export function part(
  p: Node3,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  shape = "box",
) {
  const m =
    shape === "box"
      ? CreateBox("plate", {})
      : shape === "ring"
        ? CreateTorus("rim", {
            diameter: 1,
            thickness: 0.055,
            tessellation: 32,
          })
        : shape === "orb"
          ? CreateSphere("orb", { segments: 5 })
          : CreateCylinder("drum", {
              height: 1,
              diameterTop: shape === "cone" ? 0 : shape === "cap" ? 0.6 : 1,
              tessellation: shape === "hex" ? 6 : 12,
            });
  m.scaling.set(w, h, d);
  m.position.set(x, y, z);
  m.parent = p;
  m.material = mat(c);
  m.isPickable = false;
  return m;
}
export function merge(root: Node3) {
  const batches = new Map<string, Mesh[]>();
  for (const m of root.getChildMeshes() as Mesh[]) {
    const k = m.material!.name;
    if (!batches.has(k)) batches.set(k, []);
    batches.get(k)!.push(m);
  }
  for (const meshes of batches.values())
    if (meshes.length > 1) {
      const m = Mesh.MergeMeshes(meshes, true, true)!;
      m.setParent(root);
    }
}
export function hero(i: number) {
  const root = group(),
    body = group(root),
    c = roles[i].color;
  const head = group(body, 0, 2.06, 0);
  part(body, ink, 0, 1.2, 0, 0.54, 0.67, 0.45, "cap");
  part(body, c, 0, 1.49, 0, 0.94, 0.62, 0.58, "cap").rotation.z = Math.PI;
  part(body, chrome, 0, 1.14, 0, 0.63, 0.12, 0.53, "hex");
  part(body, ink, 0, 1.5, -0.29, 0.46, 0.58, 0.23, "hex");
  part(body, c, 0, 1.5, -0.426, 0.22, 0.23, 0.06).rotation.z = 0.78;
  part(head, c, 0, 0, 0, 0.82, 0.76, 0.75, "orb");
  part(head, ink, 0, -0.01, 0.12, 0.86, 0.43, 0.72, "orb");
  part(head, light, 0, 0.01, 0.423, 0.52, 0.086, 0.12);
  part(head, chrome, 0, -0.23, 0.18, 0.52, 0.2, 0.46, "hex");
  const limbs = [-1, 1].map((s) => {
    const arm = group(body, s * 0.52, 1.64),
      leg = group(body, s * 0.224, 1);
    part(arm, ink, 0, -0.34, 0, 0.22, 0.66, 0.24, "tube");
    part(arm, c, 0, 0, 0, i === 0 ? 0.58 : 0.4, 0.4, 0.51, "cap");
    part(arm, chrome, 0, -0.51, 0, 0.355, 0.36, 0.35, "hex");
    part(arm, ink, 0, -0.77, 0.06, 0.31, 0.31, 0.32, "orb");
    part(leg, ink, 0, -0.38, 0, 0.29, 0.76, 0.31, "tube");
    part(leg, c, 0, -0.65, 0, 0.4, 0.47, 0.41, "cap");
    part(leg, ink, 0, -0.895, 0.08, 0.415, 0.25, 0.64);
    part(leg, light, 0, -0.94, -0.24, 0.27, 0.06, 0.03);
    if (i === 0) part(arm, chrome, s * 0.15, -0.44, 0, 0.17, 0.57, 0.51, "hex");
    if (i === 1)
      part(head, c, s * 0.31, 0.29, -0.1, 0.18, 0.67, 0.25, "cone").rotation.z =
        -s * 0.39;
    if (i === 2) {
      part(head, gold, s * 0.397, 0, 0, 0.24, 0.42, 0.42, "hex").rotation.z =
        1.57;
      part(body, steel, s * 0.29, 1.57, -0.375, 0.215, 0.81, 0.31, "tube");
    }
    if (i === 3)
      part(body, c, s * 0.34, 1.58, -0.34, 0.22, 1.15, 0.16, "cap").rotation.z =
        -s * 0.58;
    return { arm, leg, s };
  });
  if (i === 0) part(head, chrome, 0, 0.28, -0.05, 0.14, 0.37, 0.56);
  if (i === 3) part(head, gold, 0, 0.5, 0, 0.94, 1, 0.94, "ring");
  let phase = 0,
    blend = 0;
  return {
    root,
    animate(t: number, dt: number, speed: number, jump: boolean, cast: number) {
      blend += (speed - blend) * Math.min(1, dt * 12);
      phase += dt * (5 + blend * 6);
      body.position.y =
        0.034 * Math.sin(t * (2 + i * 0.32)) +
        0.09 * Math.abs(Math.sin(phase)) * blend;
      head.rotation.y = Math.sin(t * 1.5) * 0.11;
      body.rotation.x = blend * 0.17;
      for (const { arm, leg, s } of limbs) {
        const step = s * Math.sin(phase) * blend;
        leg.rotation.x = jump ? s * 0.63 : step;
        arm.rotation.x =
          cast > 0 ? 1.5 + Math.sin(cast * 8) * 0.25 : jump ? -0.8 : -step;
        arm.rotation.z =
          s *
          (0.13 +
            (jump
              ? 0.74
              : cast > 0
                ? 0.28 + i * 0.12
                : 0.03 * Math.sin(t * 3)));
      }
    },
  };
}
export function bot(kind: string) {
  const root = group(),
    boss = kind === "puppeteer",
    swarm = kind === "swarm",
    c = boss ? "#ae48ff" : kind === "agent" ? light : hot;
  const shell = part(root, c, 0, 0, 0, 1, 1.12, 1, "cap");
  part(root, ink, 0, 0.11, 0, 1.13, 0.45, 1.13, "hex");
  part(root, gold, 0, 0.1, -0.53, 0.56, 0.12, 0.12);
  part(root, chrome, 0, -0.58, 0, 0.63, 0.2, 0.63, "tube");
  for (const s of [-1, 1]) {
    part(root, c, s * 0.67, 0, 0, 0.31, 0.58, 0.43, "orb");
    if (boss) {
      part(root, ink, 0, -0.93, 0, 1.52, 1.2, 1.47, "cap");
      part(root, hot, s * 0.39, 0.77, 0, 0.31, 0.88, 0.33, "cone").rotation.z =
        -s * 0.35;
      part(root, chrome, s * 0.87, 0.23, 0, 0.89, 0.18, 0.2).rotation.z =
        s * 0.58;
      part(root, hot, s * 1.28, 0.54, 0, 0.43, 0.47, 0.43, "hex");
      for (let j = 0; j < 3; j++)
        part(root, gold, s * (1.14 + j * 0.14), -0.38, 0, 0.022, 1.7, 0.022);
    } else if (swarm || kind === "infiltrator")
      part(root, ink, s * 0.66, 0.38, 0, 0.29, 0.92, 0.31, "cone").rotation.z =
        -s * 0.85;
  }
  root.scaling.setAll(boss ? 1.85 : swarm ? 0.48 : 0.79);
  return { root, shell };
}
