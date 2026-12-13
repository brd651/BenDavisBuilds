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
export const ink = "#18212d",
  steel = "#505963",
  chrome = "#b4bfc0",
  light = "#82eee1",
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
      [steel, ink, chrome].includes(c)
        ? 0.028
        : [light, hot].includes(c)
          ? 0.52
          : 0.061,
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
            tessellation: 14,
          })
        : shape === "orb"
          ? CreateSphere("orb", { segments: 3 })
          : CreateCylinder("drum", {
              height: 1,
              diameterTop: shape === "cone" ? 0 : shape === "cap" ? 0.6 : 1,
              tessellation: shape === "hex" ? 6 : 14,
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
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
// A turned profile. Doubled rings create machined lips and stepped collars.
export function lathe(
  p: Node3,
  c: string,
  x: number,
  y: number,
  z: number,
  profile: number[][],
  sides = 16,
  squash = 1,
) {
  const data = new VertexData(),
    positions: number[] = [],
    indices: number[] = [],
    normals: number[] = [],
    uvs: number[] = [];
  for (let j = 0; j < profile.length; j++) {
    const [height, r] = profile[j];
    for (let i = 0; i <= sides; i++) {
      const angle = (i * 2 * Math.PI) / sides;
      positions.push(Math.cos(angle) * r, height, Math.sin(angle) * r * squash);
      uvs.push(i / sides, j / (profile.length - 1));
      const a = j * (sides + 1) + i,
        b = a + sides + 1;
      if (j < profile.length - 1 && i < sides)
        indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  VertexData.ComputeNormals(positions, indices, normals);
  Object.assign(data, { positions, indices, normals, uvs });
  const m = new Mesh("turned");
  data.applyToMesh(m);
  m.parent = p;
  m.position.set(x, y, z);
  m.material = mat(c);
  m.isPickable = false;
  return m;
}
const prints = new Map<string, StandardMaterial>();
function paint(label: string, tint: string, tile = false) {
  const id = label + tint;
  if (prints.has(id)) return prints.get(id)!;
  const tex = new DynamicTexture(
    id,
    { width: 512, height: tile ? 512 : 128 },
    undefined,
    true,
  );
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = tile ? "#48525b" : "#101d41";
  ctx.fillRect(0, 0, 512, 512);
  ctx.lineWidth = 5;
  ctx.strokeStyle = tile ? "#20242c" : tint;
  ctx.strokeRect(4, 4, 504, tile ? 504 : 120);
  if (tile) {
    for (let j = 0; j < 512; j++) {
      ctx.fillStyle =
        "rgba(21,18,11," + 0.12 * (0.5 + 0.5 * Math.sin(j * 38.713)) + ")";
      ctx.fillRect(0, j, 512, 1);
    }
    for (let k = 0; k < 6; k++) {
      ctx.strokeStyle = k === 2 ? "#a6905e" : "#343e45";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 303 + k * 12);
      ctx.lineTo(240 - k * 4, 303 + k * 12);
      ctx.lineTo(344 - k * 4, 407 + k * 12);
      ctx.lineTo(512, 407 + k * 12);
      ctx.stroke();
      ctx.fillStyle = "#928261";
      ctx.beginPath();
      ctx.arc(345 - k * 4, 407 + k * 12, 5, 0, 6.283);
      ctx.fill();
    }
    ctx.strokeStyle = "#95a5aa";
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, 492, 492);
    for (const x of [24, 488])
      for (const y of [24, 488]) {
        ctx.fillStyle = "#152840";
        ctx.fillRect(x - 5, y - 5, 10, 10);
      }
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i === 0 ? tint : "#223251";
      ctx.fillRect(60 + i * 15, 37, 10, 18);
    }
    ctx.strokeStyle = "#596463";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 225);
    ctx.lineTo(145, 225);
    ctx.lineTo(202, 282);
    ctx.lineTo(512, 282);
    ctx.stroke();
  } else {
    ctx.fillStyle = tint;
    ctx.fillRect(18, 16, 8, 96);
    ctx.fillStyle = "#f0faff";
    ctx.font = "bold 72px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, 260, 89, 432);
  }
  tex.update();
  const m = new StandardMaterial(id);
  m.diffuseTexture = tex;
  m.emissiveColor = tile ? new Color3(0.065, 0.08, 0.13) : Color3.White();
  if (!tile) {
    m.emissiveTexture = tex;
    m.disableLighting = true;
  }
  m.specularColor = new Color3(0.22, 0.24, 0.32);
  prints.set(id, m);
  return m;
}
export function deck(p: Node3, c: string, w: number, d: number, y = 0) {
  const m = part(p, steel, 0, y - 0.38, 0, w, 0.75, d);
  m.material = paint("floor" + w, c, true);
  const tex = (m.material as StandardMaterial).diffuseTexture as DynamicTexture;
  tex.wrapU = tex.wrapV = 1;
  tex.uScale = w / 4;
  tex.vScale = d / 4;
  return m;
}
export function sign(
  p: Node3,
  label: string,
  c: string,
  x: number,
  y: number,
  z: number,
  width: number,
) {
  const m = CreatePlane("sign", {
    width,
    height: width / 4,
    sideOrientation: Mesh.DOUBLESIDE,
  });
  m.position.set(x, y, z);
  m.parent = p;
  m.material = paint(label, c);
  m.isPickable = false;
  return m;
}
export function consoleUnit(p: Node3, x: number, z: number, c: string) {
  const n = group(p, x, 0, z);
  // Keep the display below the low shoulder camera on the relay approach.
  n.scaling.y = 0.75;
  lathe(
    n,
    steel,
    0,
    0,
    0,
    [
      [0, 0.92],
      [0.14, 0.92],
      [0.26, 0.67],
      [0.89, 0.54],
      [1, 0.9],
      [1.2, 0.9],
      [1.26, 0],
    ],
    8,
    0.7,
  );
  part(n, ink, 0, 1.64, 0.12, 1.53, 0.92, 0.16).rotation.x = 0.24;
  for (let i = 0; i < 4; i++)
    part(
      n,
      i === 0 ? gold : c,
      -0.25 + i * 0.09,
      1.39 + i * 0.14,
      -0.06 - i * 0.03,
      0.57 + i * 0.16,
      0.06,
      0.04,
    );
  for (let i = 0; i < 6; i++)
    part(
      n,
      i % 3 ? light : gold,
      -0.54 + i * 0.2,
      1.3,
      -0.36,
      0.12,
      0.05,
      0.15,
    );
  return n;
}
// Keep moving joints separate, but bake the paint of rigid parts into vertex colors.
export function bake(joint: Node3, skip: Mesh[] = []) {
  const pieces = joint
    .getChildMeshes(true)
    .filter((m) => !skip.includes(m as Mesh)) as Mesh[];
  if (pieces.length < 2) return;
  const paint = mat("#ffffff");
  paint.emissiveColor.set(0.055, 0.055, 0.055);
  for (const mesh of pieces) {
    const color = (mesh.material as StandardMaterial).diffuseColor;
    const buffer = new Float32Array(mesh.getTotalVertices() * 4);
    for (let j = 0; j < buffer.length; j += 4) {
      buffer[j] = color.r;
      buffer[j + 1] = color.g;
      buffer[j + 2] = color.b;
      buffer[j + 3] = 1;
    }
    mesh.setVerticesData("color", buffer);
    mesh.material = paint;
  }
  const merged = Mesh.MergeMeshes(pieces, true, true)!;
  merged.setParent(joint);
}
