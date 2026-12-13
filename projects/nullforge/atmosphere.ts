import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { group, part, ink, steel, gold, chrome, type Node3 } from "./assets.ts";
import { districts, towerSites } from "./scenario.ts";

// Paint the sky behind the transparent scene, once per canvas.
export function horizon(canvas: HTMLCanvasElement) {
  const sky = document.createElement("canvas");
  sky.width = 768;
  sky.height = 384;
  sky.id = "horizon";
  canvas.before(sky);
  const c = sky.getContext("2d")!;
  const grad = c.createLinearGradient(0, 0, 0, 384);
  [
    "#101e41",
    "#344d73",
    "#557a99",
    "#b69d87",
    "#f3ae6e",
    "#68818a",
    "#3c485d",
    "#202b3a",
  ].forEach((color, i) => grad.addColorStop(i / 7, color));
  c.fillStyle = grad;
  c.fillRect(0, 0, 768, 384);
  let seed = 521;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let n = 8; n < 512; n *= 2) {
    const l = document.createElement("canvas");
    l.width = n;
    l.height = n / 2;
    const plane = l.getContext("2d")!;
    for (let j = 0; j < (n * n) / 2; j++) {
      plane.fillStyle = rand() > 0.55 ? "#f9dabc" : "#0a143b";
      plane.fillRect(j % n, Math.floor(j / n), 1, 1);
    }
    c.globalCompositeOperation = "overlay";
    c.globalAlpha = 0.29 * (8 / n) ** 0.36;
    c.drawImage(l, 0, 0, 768, 384);
  }
  c.globalAlpha = 0.81;
  c.globalCompositeOperation = "source-over";
  for (let i = 0; i < 340; i++) {
    c.fillStyle = "#fff4dd";
    c.fillRect(rand() * 768, rand() * rand() * 156, 0.35 + rand(), 0.68);
  }
}
const atlas = new Map<string, StandardMaterial>();
export function contact(parent: Node3, kind: "city" | "room" | "feet") {
  const n = kind === "city" ? 48 : kind === "room" ? 28 : 1.22;
  const m = CreateGround(kind, { width: n, height: kind === "room" ? 32 : n });
  m.parent = parent;
  m.position.y = 0.077;
  m.isPickable = false;
  if (!atlas.has(kind)) {
    const a = new StandardMaterial("baked occlusion");
    const tex = new DynamicTexture(
      "AO",
      kind === "feet" ? 64 : 768,
      undefined,
      true,
    );
    const c = tex.getContext() as CanvasRenderingContext2D;
    const { width, height } = tex.getSize();
    c.translate(width / 2, height / 2);
    c.scale(width / n, -height / (kind === "room" ? 32 : n));
    function pool(x: number, z: number, r: number, d = 0.9) {
      const g = c.createRadialGradient(x, z, 0.01, x, z, r);
      g.addColorStop(0, "rgba(0,5,12," + d + ")");
      g.addColorStop(0.58, "rgba(0,6,12," + d * 0.6 + ")");
      g.addColorStop(1, "rgba(1,6,19,0)");
      c.fillStyle = g;
      c.fillRect(x - r, z - r, 2 * r, 2 * r);
    }
    if (kind === "city") {
      for (const [x, z] of towerSites) {
        pool(x, z, 8);
        c.fillStyle = "rgba(2,8,18,.43)";
        c.beginPath();
        c.moveTo(x + 4, z + 3);
        c.lineTo(x - 3.4, z - 3.5);
        c.lineTo(x - 14, z + 3);
        c.lineTo(x - 9, z + 11);
        c.lineTo(x - 1, z + 11);
        c.fill();
      }
      c.fillStyle = "rgba(3,9,15,.31)";
      c.fillRect(-17, 7, 23, 4);
      for (const [x, z] of [
        [0, -9],
        [7, -4],
        [-8, 6],
        [12, -2],
      ])
        pool(x, z, 2.9);
    } else if (kind === "room") {
      for (const side of [-1, 1]) {
        for (let j = -12; j <= 12; j += 6) pool(side * 13, j, 7);
        pool(side * 8, -6, 4.9);
        pool(side * 7, 0, 6.7);
      }
      pool(0, 9, 6);
    } else pool(0, 0, 0.6);
    tex.hasAlpha = true;
    tex.update();
    a.diffuseTexture = tex;
    a.useAlphaFromDiffuseTexture = true;
    a.diffuseColor = Color3.Black();
    a.disableLighting = true;
    atlas.set(kind, a);
  }
  m.material = atlas.get(kind)!;
  return m;
}
export function substrate(p: Node3) {
  const base = part(p, ink, 0, -21, 0, 338, 8, 338, "tube");
  base.scaling.x = base.scaling.z = 375;
  for (let i = 0; i < 34; i++) {
    const n = group(p);
    n.rotation.y = (i * 2 * Math.PI) / 34;
    for (let j = 0; j < 4; j++) {
      const r = 41 + 19 * j,
        h = 6 + ((i * 31 + j * 5) % 11);
      const x = (i + j) % 2 ? 2 : -2;
      // Clear the lowered district and both ramp approaches.
      const yaw = n.rotation.y,
        wx = x * Math.cos(yaw) + r * Math.sin(yaw),
        wz = r * Math.cos(yaw) - x * Math.sin(yaw);
      if (
        districts.some(
          (d) => d.y < 0 && Math.abs(d.x - wx) < 40 && Math.abs(d.z - wz) < 40,
        )
      )
        continue;
      part(n, i % 3 ? steel : "#395450", x, -17 + h / 2, r, 5.3, h, 10, "hex");
      part(n, ink, x, -17 + h, r, 4.8, 0.8, 9.5);
      for (let k = 0; k < 3; k++)
        part(n, gold, x + 2.49, -17 + h - 0.26, r + k * 1.23, 0.85, 0.33, 0.45);
    }
    part(n, "#9e743a", -2, -16.87, 56, 0.51, 0.21, 108);
    const h = 14 + ((i * 11) % 22);
    part(n, steel, 0, h / 2 - 16, 139, 9, h, 7, "hex");
    for (let j = 0; j < 3; j++)
      part(n, chrome, -3 + 3 * j, h - 15, 139, 1.4, 6, 6);
    for (const r of [132, 134]) part(n, ink, 0, 3, r, 24.9, 0.51, 1);
  }
  for (const r of [258, 278]) part(p, steel, 0, -3, 0, r, 6, r, "ring");
}
