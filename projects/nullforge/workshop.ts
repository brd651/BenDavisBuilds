import { Bone } from "@babylonjs/core/Bones/bone";
import { Skeleton } from "@babylonjs/core/Bones/skeleton";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { group, Mesh, type Node3 } from "./assets.ts";

let reflection: DynamicTexture;
const finishes = new Map<string, StandardMaterial>();
export function finish(key: string) {
  const old = finishes.get(key);
  if (old) return old;
  const m = new StandardMaterial(key);
  const spec: Record<string, number[]> = {
    dermis: [0.12, 17],
    textile: [0.08, 8],
    lamp: [0, 1],
    alloy: [0.69, 46],
    enamel: [0.38, 27],
    glass: [0.85, 78],
  };
  const [power, exponent] = spec[key];
  m.specularColor = new Color3(power, power, power);
  m.specularPower = exponent;
  m.emissiveColor = Color3.White().scale(key === "lamp" ? 0.9 : 0.014);
  m.backFaceCulling = false;
  if (key === "alloy" || key === "textile") {
    const t = new DynamicTexture(
      key + " grain",
      { width: 128, height: 128 },
      undefined,
      true,
    );
    const c = t.getContext() as CanvasRenderingContext2D;
    for (let j = 0; j < 128; j++) {
      const v =
        key === "alloy"
          ? 185 + Math.floor(59 * (0.5 + 0.5 * Math.cos(j * 31.79)))
          : 188 + 12 * (j % 2);
      c.fillStyle = "rgb(" + [v, v, v].join(",") + ")";
      c.fillRect(0, j, 128, 1);
    }
    t.update();
    m.specularTexture = t;
  }
  if (key === "alloy" || key === "glass") {
    if (!reflection) {
      reflection = new DynamicTexture(
        "studio horizon",
        { width: 512, height: 256 },
        undefined,
        true,
      );
      const c = reflection.getContext() as CanvasRenderingContext2D;
      const g = c.createLinearGradient(0, 0, 0, 256);
      for (const [i, col] of [
        "#23354e",
        "#080b17",
        "#7190ad",
        "#fff8ce",
        "#06172a",
        "#20181a",
        "#100f1c",
        "#758398",
        "#00020b",
      ].entries())
        g.addColorStop(i / 8, col);
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#ffffeb";
      c.fillRect(55, 28, 18, 100);
      c.fillRect(80, 28, 5, 100);
      c.fillRect(340, 0, 62, 56);
      reflection.coordinatesMode = Texture.SPHERICAL_MODE;
      reflection.level = 0.21;
      reflection.update();
    }
    m.reflectionTexture = reflection;
  }
  finishes.set(key, m);
  return m;
}
type Doc = {
  nodes: { name: string; children?: number[]; translation: number[] }[];
  skins?: { joints: number[] }[];
  accessors: {
    bufferView: number;
    type: string;
    componentType: number;
    count: number;
  }[];
  bufferViews: { byteOffset: number }[];
  materials: { name: string }[];
  meshes: {
    primitives: {
      material: number;
      indices: number;
      attributes: Record<string, number>;
    }[];
  }[];
  animations?: {
    name: string;
    samplers: { output: number }[];
    channels: { sampler: number; target: { node: number } }[];
  }[];
};
// Only the packed, single-mesh GLB profile emitted by studio/form.py.
// esbuild embeds the immutable bytes. No URL resolution or external decoders.
const cache = new WeakMap<Uint8Array, ReturnType<typeof unpack>>();
function unpack(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const len = view.getUint32(12, true);
  const doc: Doc = JSON.parse(
    new TextDecoder().decode(data.subarray(20, 20 + len)),
  );
  function read(i: number) {
    const a = doc.accessors[i],
      count =
        a.count *
          ({ VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[a.type] ||
        a.count;
    const offset =
      data.byteOffset + 28 + len + doc.bufferViews[a.bufferView].byteOffset;
    const ArrayType =
      a.componentType === 5126
        ? Float32Array
        : a.componentType === 5123
          ? Uint16Array
          : a.componentType === 5121
            ? Uint8Array
            : Uint32Array;
    return new ArrayType(data.buffer as ArrayBuffer, offset, count);
  }
  const parts = doc.meshes[0].primitives.map((p) => {
    const v = new VertexData(),
      a = p.attributes;
    v.positions = read(a.POSITION) as Float32Array;
    v.normals = read(a.NORMAL) as Float32Array;
    v.uvs = read(a.TEXCOORD_0) as Float32Array;
    v.indices = read(p.indices) as Uint16Array;
    v.colors = Float32Array.from(read(a.COLOR_0), (x) => x / 255);
    if (a.JOINTS_0 !== undefined) {
      v.matricesIndices = Float32Array.from(read(a.JOINTS_0));
      v.matricesWeights = Float32Array.from(read(a.WEIGHTS_0), (x) => x / 255);
    }
    return { v, key: doc.materials[p.material].name };
  });
  const clips: Record<string, Record<string, number[]>> = {};
  for (const clip of doc.animations ?? []) {
    const tracks: Record<string, number[]> = {};
    for (const c of clip.channels) {
      const q = read(clip.samplers[c.sampler].output);
      tracks[doc.nodes[c.target.node].name] = Array.from(
        { length: q.length / 4 },
        (_, i) => 2 * Math.atan2(q[i * 4], q[i * 4 + 3]),
      );
    }
    clips[clip.name] = tracks;
  }
  return { parts, doc, clips };
}
export function instantiate(data: Uint8Array, parent?: Node3) {
  let model = cache.get(data);
  if (!model) {
    model = unpack(data);
    cache.set(data, model);
  }
  const { doc, parts, clips } = model,
    root = group(parent ?? null);
  const bones: Record<string, Bone> = {},
    rest: Record<string, Vector3> = {};
  let skeleton: Skeleton | undefined;
  if (doc.skins) {
    skeleton = new Skeleton(doc.nodes[0].name, "rig", root.getScene());
    for (const [index, n] of doc.skins[0].joints.entries()) {
      const node = doc.nodes[n],
        par = doc.nodes.find((a) => a.children?.includes(n));
      const v = Vector3.FromArray(node.translation);
      rest[node.name] = v;
      bones[node.name] = new Bone(
        node.name,
        skeleton,
        par ? bones[par.name] : null,
        Matrix.Translation(v.x, v.y, v.z),
        null,
        null,
        index,
      );
    }
    const rig = skeleton;
    root.onDisposeObservable.addOnce(() => rig.dispose());
  }
  const meshes = parts.map(({ v, key }) => {
    const m = new Mesh(key);
    v.applyToMesh(m);
    m.parent = root;
    m.material = finish(key);
    m.isPickable = false;
    if (skeleton) {
      m.skeleton = skeleton;
      m.getBoundingInfo().scale(1.55);
    }
    return m;
  });
  return { root, meshes, bones, rest, clips };
}
