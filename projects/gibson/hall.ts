import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { finish, polishedDeck, lightBox } from "./optics.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bankNames, type State, type Options, type World } from "./model.ts";
import { createDisplays } from "./displays.ts";

// Ellingson exchange hall. Dimensions are metres. The system exists as one
// installation of data columns, while the command theatre looks into it.
const steel = (color: number, roughness = 0.42, metalness = 0.72) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const dark = steel(0x10191d, 0.31, 0.82),
  black = steel(0x080d10, 0.27, 0.65),
  edge = steel(0x35444a, 0.34, 0.75),
  brass = steel(0x8b6742, 0.48, 0.66);
const boxGeometries = new Map<string, THREE.BufferGeometry>();
const addBox = (
  parent: THREE.Object3D,
  name: string,
  size: [number, number, number],
  at: [number, number, number],
  material: THREE.Material,
  bankId?: number,
) => {
  const key =
    size.map((v) => v.toFixed(3)).join(",") +
    (material.transparent ? "pane" : "shell");
  let geometry = boxGeometries.get(key);
  if (!geometry) {
    const bevel = Math.min(...size);
    geometry =
      bevel >= 0.092 &&
      bevel < 2 &&
      Math.max(...size) < 9 &&
      !material.transparent
        ? new RoundedBoxGeometry(...size, 1, Math.min(0.019, bevel * 0.118))
        : new THREE.BoxGeometry(...size);
    boxGeometries.set(key, geometry);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...at);
  mesh.castShadow = Math.max(...size) > 1.15;
  mesh.receiveShadow = true;
  if (bankId !== undefined) mesh.userData.bankId = bankId;
  parent.add(mesh);
  return mesh;
};
const cylinderGeometries = new Map<string, THREE.CylinderGeometry>();
const cylinder = (
  parent: THREE.Object3D,
  r1: number,
  r2: number,
  length: number,
  at: [number, number, number],
  material: THREE.Material,
  sides = 12,
) => {
  const key = [r1, r2, length, sides].map((v) => v.toFixed(3)).join(",");
  let geometry = cylinderGeometries.get(key);
  if (!geometry) {
    geometry = new THREE.CylinderGeometry(r1, r2, length, sides);
    cylinderGeometries.set(key, geometry);
  }
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.castShadow = length > 1.15;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

export function createHall(floating: boolean): World {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080d11);
  const atmosphericFog = new THREE.FogExp2(0x263449, 0.018);
  scene.fog = atmosphericFog;
  const root = new THREE.Group();
  root.name = "Ellingson data exchange";
  scene.add(root);
  const displays = createDisplays();
  const centers: [number, number, number][] = bankNames.map((_, i) => [
    i === 14 ? -5.45 : i % 2 ? 3.85 : -3.85,
    3.25,
    -2.5 - Math.floor(i / 2) * 3.0,
  ]);

  // Massive room shell, continuous black ceiling and copper-lit service bays.
  const grimeCanvas = document.createElement("canvas");
  grimeCanvas.width = 512;
  grimeCanvas.height = 512;
  const grimeCtx = grimeCanvas.getContext("2d")!;
  grimeCtx.fillStyle = "#171d1e";
  grimeCtx.fillRect(0, 0, 512, 512);
  let grimeSeed = 9721;
  const grimeRand = () => {
    grimeSeed = (grimeSeed * 1664525 + 1013904223) >>> 0;
    return grimeSeed / 4294967296;
  };
  for (let i = 0; i < 2800; i++) {
    const x = grimeRand() * 512,
      y = grimeRand() * 512;
    grimeCtx.fillStyle =
      grimeRand() > 0.5 ? "rgba(175,191,174,.075)" : "rgba(0,0,0,.12)";
    grimeCtx.fillRect(x, y, grimeRand() * 2 + 0.3, grimeRand() * 7 + 0.3);
  }
  for (let i = 0; i < 75; i++) {
    const x = grimeRand() * 512,
      y = grimeRand() * 512;
    grimeCtx.strokeStyle = "rgba(193,171,134,.10)";
    grimeCtx.beginPath();
    grimeCtx.moveTo(x, y);
    grimeCtx.lineTo(x + grimeRand() * 26, y + grimeRand() * 2);
    grimeCtx.stroke();
  }
  const grimeMap = new THREE.CanvasTexture(grimeCanvas);
  grimeMap.wrapS = grimeMap.wrapT = THREE.RepeatWrapping;
  grimeMap.repeat.set(8, 12);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x292d2b,
    map: grimeMap,
    roughness: 0.38,
    metalness: 0.63,
  });
  addBox(
    root,
    "raised structural floor",
    [23, 0.42, 34],
    [0, -0.42, -8],
    floorMat,
  );
  const texture = finish();
  for (const metal of [dark, edge, black, brass]) {
    metal.roughnessMap = texture;
    metal.bumpMap = texture;
    metal.bumpScale = 0.0005;
    metal.roughness += 0.085;
  }
  const { deck: mirror, sync: floorLight } = polishedDeck(texture);
  if (!floating) mirror.getRenderTarget().texture.type = THREE.UnsignedByteType;
  mirror.name = "soft black mirror floor";
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, -0.207, -8);
  root.add(mirror);
  addBox(root, "upper service deck", [23, 0.25, 34], [0, 8.7, -8], dark);
  // Warm service vestibule at the near end of the hall.
  addBox(root, "entrance bulkhead", [23, 9, 0.25], [0, 4.2, 8.97], black);
  const frost = new THREE.MeshStandardMaterial({
    color: 0x853625,
    emissive: 0xfa6d34,
    emissiveIntensity: 0.67,
    roughness: 0.82,
  });
  const overhead = new THREE.PointLight(0xff7236, 34, 20, 1.8);
  overhead.position.set(0, 2.5, 7.5);
  scene.add(overhead);
  for (const side of [-1, 1]) {
    addBox(
      root,
      "etched fire door",
      [1.82, 4.8, 0.14],
      [side * 0.94, 2.27, 8.66],
      frost,
    );
    addBox(
      root,
      "polished vestibule lining",
      [0.26, 5.8, 1.4],
      [side * 1.99, 2.55, 8.42],
      edge,
    );
    addBox(
      root,
      "door plate",
      [0.085, 1.38, 0.14],
      [side * 0.18, 1.67, 8.53],
      brass,
    );
    for (let j = 0; j < 5; j++) {
      addBox(
        root,
        "frosted service glass",
        [1.12, 4.6, 0.22],
        [side * (3.3 + 1.57 * j), 2.31, 8.55],
        dark,
      );
      addBox(
        root,
        "transom light",
        [1.12, 0.085, 0.18],
        [side * (3.3 + 1.57 * j), 4.78, 8.51],
        frost,
      );
    }
  }
  addBox(root, "door header", [4.18, 0.31, 0.45], [0, 4.82, 8.59], edge);
  addBox(root, "rear bulkhead", [23, 9.2, 0.55], [0, 4.15, -25.5], dark);
  addBox(root, "west bulkhead", [0.5, 9.2, 34], [-11.5, 4.15, -8], dark);
  addBox(root, "east bulkhead", [0.5, 9.2, 34], [11.5, 4.15, -8], dark);
  // Deep-set warm clerestories, each divided by a structural mullion.
  const amberPane = new THREE.MeshStandardMaterial({
    color: 0xff9d67,
    emissive: 0xb94320,
    emissiveIntensity: 0.42,
    roughness: 0.54,
    metalness: 0.15,
  });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = -22 + i * 4.7;
      addBox(
        root,
        "amber clerestory",
        [0.12, 2.0, 3.75],
        [side * 11.22, 6.75, z],
        amberPane,
      );
      addBox(
        root,
        "clerestory mullion",
        [0.23, 2.3, 0.1],
        [side * 11.1, 6.75, z - 1.9],
        edge,
      );
      addBox(
        root,
        "clerestory sill",
        [0.34, 0.13, 4.0],
        [side * 11.05, 5.62, z],
        brass,
      );
    }
  }
  // Floor plates and precision joints make a legible scale grid.
  const seam = new THREE.MeshStandardMaterial({
    color: 0x344047,
    roughness: 0.42,
    metalness: 0.7,
  });
  for (let x = -10.2; x <= 10.21; x += 2.55)
    addBox(
      root,
      "floor expansion seam",
      [0.013, 0.012, 33.2],
      [x, -0.201, -8],
      seam,
    );
  for (let z = -24; z <= 8; z += 2.45)
    addBox(
      root,
      "floor expansion seam",
      [22, 0.013, 0.025],
      [0, -0.201, z],
      seam,
    );
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x171f22,
    map: grimeMap,
    roughness: 0.31,
    metalness: 0.83,
  });
  for (let z = -23; z <= 7; z += 4.9)
    for (let x = -10.2; x <= 10.2; x += 5.1) {
      addBox(
        root,
        "flush access hatch",
        [1.08, 0.022, 1.2],
        [x, -0.188, z],
        plateMat,
      );
      for (const [dx, dz] of [
        [-0.42, -0.48],
        [0.42, -0.48],
        [-0.42, 0.48],
        [0.42, 0.48],
      ])
        cylinder(
          root,
          0.025,
          0.025,
          0.025,
          [x + dx, -0.166, z + dz],
          brass,
          8,
        ).rotation.x = Math.PI / 2;
    }
  // Recessed cable trenches follow the perimeter and branch into the installation.
  for (const side of [-1, 1]) {
    addBox(
      root,
      "power trunk",
      [0.46, 0.19, 31.5],
      [side * 9.75, -0.09, -8],
      black,
    );
    for (let z = -23; z < 8; z += 1.2) {
      cylinder(
        root,
        0.032,
        0.032,
        1.15,
        [side * 9.75, 0.02, z],
        brass,
        8,
      ).rotation.x = Math.PI / 2;
    }
  }
  // Structural roof trusses, cable trays and industrial pendants.
  for (let z = -23; z < 9; z += 4) {
    addBox(root, "roof cross girder", [22, 0.32, 0.36], [0, 8.2, z], edge);
    for (const side of [-1, 1])
      addBox(
        root,
        "girder web",
        [0.14, 1.55, 0.22],
        [side * 10.45, 7.23, z],
        dark,
      );
  }
  for (const x of [-9, -6, 6, 9]) {
    addBox(root, "cable tray", [0.46, 0.16, 31], [x, 8.45, -8], black);
    for (let z = -22; z < 8; z += 0.65)
      addBox(root, "tray rung", [0.55, 0.027, 0.035], [x, 8.35, z], edge);
  }
  const pendantMat = new THREE.MeshStandardMaterial({
    color: 0xd1a16f,
    emissive: 0xd4773d,
    emissiveIntensity: 0.18,
  });
  for (const x of [-8, 8])
    for (const z of [-20, -11, -2, 7]) {
      addBox(root, "pendant housing", [0.85, 0.12, 0.32], [x, 7.8, z], black);
      addBox(
        root,
        "warm diffuser",
        [0.68, 0.025, 0.22],
        [x, 7.72, z],
        pendantMat,
      );
    }

  // Service gallery. Paired return and supply lines are suspended below the
  // joists. Dark insulation and nickel collars catch the fluorescent work light.
  const nickel = steel(0x81959a, 0.29, 0.8);
  const insulation = steel(0x273538, 0.69, 0.29);
  const tube = new THREE.MeshBasicMaterial({
    color: new THREE.Color(3.2, 3.55, 3.75),
  });
  const sodium = new THREE.MeshBasicMaterial({
    color: new THREE.Color(3.2, 1.36, 0.39),
  });
  const turn = Math.PI / 2;
  for (const side of [-1, 1]) {
    for (const [x, diameter] of [
      [0.32, 0.17],
      [0.74, 0.116],
      [1.01, 0.067],
      [4.05, 0.16],
      [4.42, 0.118],
      [6.4, 0.235],
    ]) {
      cylinder(
        root,
        diameter,
        diameter,
        33,
        [x * side, 7.92, -8],
        x > 0.7 ? dark : insulation,
        16,
      ).rotation.x = turn;
      for (let z = -23; z <= 8; z += 4)
        cylinder(
          root,
          diameter + 0.017,
          diameter + 0.017,
          0.085,
          [x * side, 7.92, z],
          x > 0.72 ? nickel : brass,
          16,
        ).rotation.x = turn;
    }
    for (let z = -23; z < 9; z += 4) {
      addBox(
        root,
        "beam flange",
        [11, 0.055, 0.56],
        [side * 5.5, 8.03, z],
        dark,
      );
      addBox(
        root,
        "cantilever",
        [5, 0.083, 0.116],
        [side * 2.55, 7.702, z],
        edge,
      );
      for (const x of [1.24, 2.64, 4.88])
        cylinder(root, 0.021, 0.021, 0.82, [side * x, 8.102, z], nickel, 8);
      if (z > -19) {
        const x = side * 1.93;
        for (const dz of [-0.96, 0.96])
          cylinder(root, 0.017, 0.017, 1.19, [x, 7.46, z + dz], edge, 8);
        addBox(
          root,
          "enamel trough",
          [0.57, 0.14, 2.46],
          [x, 6.88, z],
          insulation,
        );
        for (const sign of [-1, 1]) {
          cylinder(
            root,
            0.038,
            0.038,
            2.26,
            [x + sign * 0.116, 6.788, z],
            tube,
            10,
          ).rotation.x = turn;
          addBox(
            root,
            "polished reflector vane",
            [0.035, 0.159, 2.48],
            [x + sign * 0.28, 6.81, z],
            nickel,
          ).rotation.z = sign * 0.25;
          addBox(
            root,
            "ceramic lamp holder",
            [0.54, 0.15, 0.1],
            [x, 6.78, z + sign * 1.14],
            dark,
          );
        }
        for (let i = -5; i <= 5; i++)
          addBox(
            root,
            "anti-glare baffle",
            [0.53, 0.084, 0.019],
            [x, 6.715, z + i * 0.2],
            edge,
          );
      }
      // Recessed return grille between upper windows.
      addBox(
        root,
        "cooling trunk",
        [0.35, 4.86, 2.67],
        [side * 11.05, 2.4, z],
        edge,
      );
      addBox(
        root,
        "air intake",
        [0.14, 3.22, 2.25],
        [side * 10.86, 2.94, z],
        black,
      );
      for (let i = 0; i < 23; i++)
        addBox(
          root,
          "return louver",
          [0.22, 0.028, 2.26],
          [side * 10.81, 1.45 + i * 0.134, z],
          edge,
        ).rotation.z = side * 0.22;
      addBox(
        root,
        "bay marker lamp",
        [0.05, 0.065, 1.76],
        [side * 10.8, 4.76, z],
        sodium,
      );
    }
    for (let i = 0; i < 7; i++) {
      for (let j = -3; j <= 3; j++)
        addBox(
          root,
          "safety glazing bar",
          [0.15, 2.04, 0.046],
          [side * 11.075, 6.75, -22 + i * 4.7 + j * 0.48],
          black,
        );
    }
    for (const x of [5.05, 7.52, 9.99]) {
      addBox(
        root,
        "partition light transom",
        [1.91, 0.07, 0.14],
        [x * side, 5.35, 8.25],
        sodium,
      );
      for (let i = 0; i < 14; i++)
        addBox(
          root,
          "vestibule blind",
          [1.92, 0.045, 0.18],
          [x * side, 2.43 + i * 0.207, 8.3],
          edge,
        ).rotation.x = -0.42;
    }
  }
  // Individual full-height illuminated file columns. Real optical depth is
  // suggested with offset glass leaves, a screened central face and hardware.
  type Column = {
    group: THREE.Group;
    section: number;
    glass: THREE.ShaderMaterial;
    indicator: THREE.MeshStandardMaterial;
    lit: THREE.MeshStandardMaterial;
    beacon: THREE.Mesh;
  };
  const columns: Column[] = [];
  const bodyGeometry = new THREE.BoxGeometry(1.03, 4.95, 0.88);
  const tagNames = [
    "AUTH",
    "ADMIN",
    "ACCT",
    "DATA",
    "USERS",
    "OVL",
    "MEM",
    "SCHED",
    "COMMS",
    "LINK",
    "FILES",
    "TRASH",
    "SHELL",
    "KERNEL",
    "TANK",
  ];
  const tagMaterials = bankNames.map((_, d) => {
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#3a2920";
    ctx.fillRect(0, 0, 384, 96);
    ctx.strokeStyle = "#c49b67";
    ctx.strokeRect(5, 5, 374, 86);
    ctx.fillStyle = "#efd4a3";
    ctx.font = "bold 37px monospace";
    ctx.fillText(`V${String(d + 1).padStart(2, "0")} / ${tagNames[d]}`, 14, 62);
    return new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      toneMapped: false,
    });
  });
  const tagGeometry = new THREE.PlaneGeometry(0.47, 0.118);
  for (let d = 0; d < 15; d++) {
    const [baseX, , cz] = centers[d];
    // Offset each pair to leave the central service aisle clear.
    for (const lane of [-0.45, 0.9]) {
      const cx = baseX + Math.sign(baseX) * lane;
      const g = new THREE.Group();
      g.name = `${bankNames[d]} tower`;
      g.position.set(cx, 0, cz);
      root.add(g);
      addBox(
        g,
        "massive black equipment plinth",
        [1.58, 0.83, 1.42],
        [0, 0.205, 0],
        black,
        d,
      );
      addBox(g, "cast steel toe", [1.72, 0.13, 1.55], [0, 0.015, 0], edge, d);
      for (const side of [-1, 1]) {
        addBox(
          g,
          "vent bank",
          [0.055, 0.44, 0.83],
          [side * 0.797, 0.17, 0],
          dark,
          d,
        );
        for (let y = 0.08; y < 0.28; y += 0.055)
          addBox(
            g,
            "vent fin",
            [0.08, 0.022, 0.9],
            [side * 0.81, y, 0],
            edge,
            d,
          );
      }
      // Cast chamfers, service cartridges and louvered vents. The paired
      // cabinets share a toe kick but have separate side rails and isolators.
      for (const side of [-1, 1]) {
        const z = side * 0.727;
        addBox(
          g,
          "fluted base door",
          [1.16, 0.415, 0.042],
          [0, 0.28, z],
          dark,
          d,
        );
        for (let j = 0; j < 6; j++)
          addBox(
            g,
            "plinth cooling slot",
            [0.85, 0.023, 0.024],
            [-0.066, 0.148 + j * 0.051, z * 1.035],
            edge,
            d,
          ).rotation.x = side * 0.24;
        for (const x of [-0.547, 0.547]) {
          for (const dy of [0.126, 0.44])
            cylinder(
              g,
              0.016,
              0.016,
              0.028,
              [x, dy, z * 1.032],
              nickel,
              8,
            ).rotation.x = turn;
          addBox(
            g,
            "vertical channel",
            [0.025, 0.24, 0.05],
            [x, 0.28, z * 1.04],
            black,
            d,
          );
        }
        addBox(
          g,
          "plinth nosing",
          [1.29, 0.036, 0.046],
          [0, 0.625, side * 0.718],
          nickel,
          d,
        );
        addBox(
          g,
          "recessed ballast",
          [1.17, 0.05, 0.042],
          [0, 0.727, side * 0.552],
          edge,
          d,
        );
        for (const x of [-0.45, -0.385, -0.32, 0.32, 0.385, 0.45])
          addBox(
            g,
            "breaker rocker",
            [0.045, 0.057, 0.038],
            [x, 0.547, side * 0.724],
            insulation,
            d,
          );
      }
      // Access seam, maker plate and recessed latch on the front of each base.
      addBox(
        g,
        "equipment label",
        [0.51, 0.14, 0.014],
        [0, 0.55, 0.715],
        brass,
        d,
      );
      const tag = new THREE.Mesh(tagGeometry, tagMaterials[d]);
      tag.position.set(0, 0.55, 0.726);
      tag.userData.bankId = d;
      g.add(tag);
      addBox(
        g,
        "service latch",
        [0.105, 0.22, 0.045],
        [0.57, 0.32, 0.735],
        edge,
        d,
      );
      const listing = displays.panels[d];
      listing.wrapT = THREE.RepeatWrapping;
      const glass = lightBox(listing, texture, d * 0.135 + (lane > 0 ? 2 : 0));
      // Four separately surfaced listings around a 3 m translucent glass body.
      addBox(g, "base collar", [1.18, 0.26, 1.1], [0, 0.731, 0], black, d);
      addBox(g, "light slit", [1.14, 0.026, 1.05], [0, 0.85, 0], edge, d);
      const body = new THREE.Mesh(bodyGeometry, glass);
      body.position.y = 3.3;
      body.userData.bankId = d;
      body.castShadow = true;
      g.add(body);
      // The four contiguous faces share one optical envelope.
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          addBox(
            g,
            "corner extrusion",
            [0.037, 5.1, 0.037],
            [sx * 0.52, 3.3, sz * 0.445],
            edge,
            d,
          );
          addBox(
            g,
            "retainer clamp",
            [0.1, 0.11, 0.1],
            [sx * 0.52, 0.91, sz * 0.445],
            brass,
            d,
          );
          addBox(
            g,
            "upper retainer",
            [0.1, 0.08, 0.1],
            [sx * 0.52, 5.69, sz * 0.445],
            brass,
            d,
          );
        }
      // Four subtle cyan edge strips, top cap, and inner service rails.
      const lit = new THREE.MeshStandardMaterial({
        color: 0x6fd9e8,
        emissive: 0x2397ae,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.4,
      });
      for (const x of [-0.485, 0.485])
        addBox(
          g,
          "edge light rail",
          [0.018, 4.7, 0.018],
          [x, 3.3, 0.455],
          lit,
          d,
        );
      addBox(g, "crown cap", [1.16, 0.12, 1.02], [0, 5.84, 0], black, d);
      addBox(g, "crown glass line", [1.08, 0.027, 0.95], [0, 5.765, 0], lit, d);
      for (const x of [-0.28, 0, 0.28])
        cylinder(g, 0.025, 0.025, 3.9, [x, 3.31, 0], edge, 8);
      // Spun metal crown, patch leads and feed-throughs in the upper deck.
      for (const sign of [-1, 1]) {
        const x = sign * 0.325;
        cylinder(g, 0.095, 0.109, 0.185, [x, 5.948, 0], edge, 12);
        cylinder(g, 0.058, 0.058, 2.575, [x, 7.2875, 0], insulation, 12);
        for (const y of [6.08, 6.17, 7.28])
          cylinder(g, 0.074, 0.074, 0.044, [x, y, 0], nickel, 12);
        addBox(
          g,
          "glass compression gasket",
          [1.012, 0.04, 0.05],
          [0, 5.71, sign * 0.456],
          nickel,
          d,
        );
        addBox(
          g,
          "sill diffuser",
          [1.012, 0.025, 0.04],
          [0, 0.88, sign * 0.46],
          lit,
          d,
        );
        for (const sx of [-1, 1]) {
          cylinder(
            g,
            0.016,
            0.016,
            4.76,
            [0.537 * sx, 3.31, 0.466 * sign],
            nickel,
            8,
          );
          for (const y of [0.996, 1.075, 5.54, 5.62])
            addBox(
              g,
              "glass keeper",
              [0.076, 0.024, 0.066],
              [sx * 0.523, y, sign * 0.45],
              nickel,
              d,
            );
        }
        for (let j = 0; j < 10; j++)
          addBox(
            g,
            "panel activity lamp",
            [0.044, 0.019, 0.012],
            [-0.22 + 0.051 * j, 0.743, 0.586 * sign],
            j % 3 === 0 ? black : lit,
            d,
          );
      }
      // Independent low-profile status lamp on each plinth.
      const indicator = new THREE.MeshStandardMaterial({
        color: 0x77d5cf,
        emissive: 0x18bfbe,
        emissiveIntensity: 1.8,
        roughness: 0.3,
      });
      addBox(
        g,
        "state indicator bezel",
        [0.24, 0.07, 0.13],
        [0.48, 0.78, 0.46],
        black,
        d,
      );
      const beacon = addBox(
        g,
        "state indicator lens",
        [0.17, 0.027, 0.073],
        [0.48, 0.789, 0.46],
        indicator,
        d,
      );
      columns.push({ group: g, section: d, glass, indicator, lit, beacon });
    }
  }

  // Conduit risers on each aisle edge, with joined elbows and service collars.
  const conduit = steel(0x29363b, 0.29, 0.82);
  for (const x of [-7.5, 7.5]) {
    for (let z = -23; z < 8; z += 0.32) {
      cylinder(root, 0.035, 0.035, 0.31, [x, 0.42, z], conduit, 10).rotation.x =
        Math.PI / 2;
    }
    for (let z = -23; z < 8; z += 4) {
      cylinder(root, 0.105, 0.105, 0.16, [x, 0.28, z], brass, 12).rotation.x =
        Math.PI / 2;
      addBox(
        root,
        "floor service junction",
        [0.52, 0.16, 0.62],
        [x, 0.14, z],
        dark,
      );
    }
  }

  // Operator island with a functional 1990s system shell as a luminous object.
  const shellMat = new THREE.MeshBasicMaterial({
    map: displays.shell,
    toneMapped: false,
  });
  const wallGroup = new THREE.Group();
  wallGroup.position.set(0, 5.08, -24.96);
  root.add(wallGroup);
  addBox(
    wallGroup,
    "command display gantry",
    [15.9, 5.15, 0.54],
    [0, 0, 0],
    black,
    15,
  );
  addBox(
    wallGroup,
    "command display steel bezel",
    [9.18, 5.13, 0.15],
    [0, 0.05, 0.29],
    edge,
    15,
  );
  // Finish the overhead mains in a raised header clear of the video image.
  addBox(
    root,
    "distribution lintel",
    [9.4, 0.49, 1.8],
    [0, 7.91, -24.21],
    dark,
  );
  addBox(
    root,
    "lintel trim",
    [9.35, 0.032, 0.056],
    [0, 7.688, -23.304],
    nickel,
  );
  const shell = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 4.95), shellMat);
  shell.name = "Video wall";
  shell.position.set(0, 0.05, 0.385);
  shell.userData.bankId = 15;
  shell.userData.keepSeparate = true;
  wallGroup.add(shell);
  addBox(
    wallGroup,
    "command display lower lip",
    [9.42, 0.16, 0.36],
    [0, -2.54, 0.32],
    black,
    15,
  );
  addBox(
    wallGroup,
    "display label strip",
    [2.5, 0.12, 0.02],
    [-5.85, 2.43, 0.39],
    brass,
    15,
  );
  // Controller cards below the projection wall. The contacts and edge
  // lights share the emergency power bus with the overhead lamps.
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 1.12;
    addBox(
      root,
      "sync rack",
      [1.088, 2.51, 0.65],
      [x, 1.057, -24.82],
      dark,
      15,
    );
    for (const side of [-1, 1]) {
      addBox(
        root,
        "rack flange",
        [0.04, 2.39, 0.042],
        [x + side * 0.481, 1.06, -24.487],
        edge,
        15,
      );
    }
    for (let j = 0; j < 5; j++) {
      const y = 0.29 + j * 0.39;
      addBox(
        root,
        "rack unit",
        [0.888, 0.356, 0.065],
        [x, y, -24.48],
        edge,
        15,
      );
      addBox(
        root,
        "deck aperture",
        [0.752, 0.219, 0.041],
        [x, y, -24.429],
        black,
        15,
      );
      for (let k = 0; k < 8; k++) {
        addBox(
          root,
          "board selector",
          [0.032, 0.025, 0.018],
          [x - 0.31 + k * 0.053, y + 0.025, -24.394],
          (k * 3 + i + j) % 5 === 0 ? sodium : insulation,
          15,
        );
      }
      addBox(
        root,
        "release lever",
        [0.15, 0.035, 0.052],
        [x + 0.229, y, -24.39],
        nickel,
        15,
      );
    }
    addBox(
      root,
      "sync circuit",
      [1, 0.018, 0.08],
      [x, 2.21, -24.384],
      sodium,
      15,
    );
  }
  // CRT stacks flank the command wall. Their concave housings have glass bulge,
  // warm phosphor edges and control banks, rather than flat web-panel shapes.
  const crtMat = new THREE.MeshPhysicalMaterial({
    color: 0x09151a,
    roughness: 0.22,
    metalness: 0.22,
    clearcoat: 0.8,
    clearcoatRoughness: 0.13,
  });
  for (const side of [-1, 1])
    for (let row = 0; row < 2; row++) {
      const x = side * 8.25,
        y = 3.9 + row * 2.13;
      addBox(
        root,
        "auxiliary display stack body",
        [2.1, 1.62, 0.72],
        [x, y, -23.8],
        black,
        15,
      );
      addBox(
        root,
        "auxiliary CRT surround",
        [1.78, 1.28, 0.16],
        [x, y, -23.37],
        edge,
        15,
      );
      const monitor = new THREE.Mesh(
        new THREE.PlaneGeometry(1.56, 1.02),
        shellMat,
      );
      monitor.position.set(x, y, -23.27);
      monitor.userData.bankId = 15;
      root.add(monitor);
      addBox(
        root,
        "CRT chin",
        [1.75, 0.19, 0.15],
        [x, y - 0.68, -23.36],
        black,
        15,
      );
      for (let k = 0; k < 5; k++) {
        const ledMat = new THREE.MeshStandardMaterial({
          color: k === 0 ? 0x55c6b8 : 0x6d6856,
          emissive: k === 0 ? 0x1db5a4 : 0x211408,
          emissiveIntensity: 0.18,
        });
        cylinder(
          root,
          0.035,
          0.035,
          0.045,
          [x - 0.61 + k * 0.2, y - 0.68, -23.26],
          ledMat,
          8,
        ).rotation.x = Math.PI / 2;
      }
      // Chunky adjustment knobs underneath the glass.
      for (let k = 0; k < 3; k++)
        cylinder(
          root,
          0.07,
          0.075,
          0.11,
          [x + 0.45 + k * 0.18, y - 0.68, -23.23],
          edge,
          12,
        ).rotation.x = Math.PI / 2;
    }
  // The command console is a deep, tactile furniture piece with twin CRTs.
  const deskZ = -7.1;
  addBox(
    root,
    "operator command console body",
    [8.5, 1.12, 1.75],
    [0, 1.1, deskZ],
    dark,
    16,
  );
  addBox(
    root,
    "inset console working surface",
    [8.72, 0.12, 1.9],
    [0, 1.71, deskZ],
    edge,
    16,
  );
  addBox(
    root,
    "console brass pinstripe",
    [8.4, 0.023, 0.026],
    [0, 1.77, deskZ + 0.89],
    brass,
    16,
  );
  // Four rounded steel trestles carry the weight of the console. The tapered
  // feet and cross braces leave the center open and visibly ground the desk.
  const supportSteel = steel(0x27363a, 0.28, 0.84);
  for (const x of [-3.55, -1.2, 1.2, 3.55]) {
    const post = new THREE.Mesh(
      new RoundedBoxGeometry(0.19, 0.66, 0.3, 3, 0.035),
      supportSteel,
    );
    post.position.set(x, 0.22, deskZ);
    root.add(post);
    const foot = new THREE.Mesh(
      new RoundedBoxGeometry(0.62, 0.09, 0.72, 3, 0.035),
      black,
    );
    foot.position.set(x, -0.16, deskZ);
    root.add(foot);
    for (const side of [-1, 1]) {
      cylinder(
        root,
        0.035,
        0.035,
        0.05,
        [x + side * 0.23, -0.007, deskZ],
        brass,
        8,
      );
    }
  }
  // Sloped service face. Ten removable equipment cassettes have machined
  // frames, recessed louvers, engraved asset tags and captive fasteners.
  const consoleFace = steel(0x1b272c, 0.37, 0.78);
  const consoleFrame = steel(0x405158, 0.28, 0.82);
  for (let bay = 0; bay < 10; bay++) {
    const x = -3.72 + bay * 0.825;
    addBox(
      root,
      "service cassette outer frame",
      [0.79, 0.64, 0.045],
      [x, 0.94, deskZ + 0.884],
      consoleFrame,
      16,
    );
    addBox(
      root,
      "console service door",
      [0.72, 0.55, 0.035],
      [x, 0.94, deskZ + 0.914],
      bay % 3 === 0 ? consoleFrame : consoleFace,
      16,
    );
    for (const [dx, dy] of [
      [-0.34, -0.25],
      [0.34, -0.25],
      [-0.34, 0.25],
      [0.34, 0.25],
    ]) {
      cylinder(
        root,
        0.014,
        0.014,
        0.012,
        [x + dx, 0.94 + dy, deskZ + 0.939],
        brass,
        8,
      ).rotation.x = Math.PI / 2;
    }
    addBox(
      root,
      "console engraved bay number",
      [0.39, 0.075, 0.018],
      [x, 0.69, deskZ + 0.94],
      brass,
      16,
    );
    for (let slot = 0; slot < 5; slot++)
      addBox(
        root,
        "console cooling louver",
        [0.38, 0.022, 0.021],
        [x - 0.02, 0.91 + slot * 0.061, deskZ + 0.94],
        black,
        16,
      );
    cylinder(
      root,
      0.025,
      0.025,
      0.024,
      [x + 0.28, 1.15, deskZ + 0.946],
      bay % 4 === 0 ? brass : edge,
      8,
    ).rotation.x = Math.PI / 2;
  }
  const amberGlass = new THREE.MeshStandardMaterial({
    color: 0x7c4a2c,
    emissive: 0xc57537,
    emissiveIntensity: 0.2,
    roughness: 0.22,
    metalness: 0.36,
    transparent: true,
    opacity: 0.76,
  });
  for (const x of [-2.8, 0, 2.8]) {
    addBox(
      root,
      "amber glass operations slate",
      [1.72, 0.025, 0.24],
      [x, 1.785, deskZ - 0.69],
      amberGlass,
      16,
    );
    addBox(
      root,
      "amber slate etched border",
      [1.78, 0.018, 0.025],
      [x, 1.802, deskZ - 0.82],
      brass,
      16,
    );
    addBox(
      root,
      "amber slate lower border",
      [1.78, 0.018, 0.025],
      [x, 1.802, deskZ - 0.56],
      brass,
      16,
    );
  }
  const engraving = document.createElement("canvas");
  engraving.width = 1024;
  engraving.height = 116;
  const ink = engraving.getContext("2d")!;
  ink.fillStyle = "#b7c5c0";
  ink.font = "bold 14px monospace";
  ink.fillText("MODEL   914  /  FIELD TERMINAL", 28, 32);
  ink.fillText("CRT   CONTROL    •    60 Hz", 28, 74);
  ink.textAlign = "center";
  for (const [j, label] of ["LEVEL", "HOLD", "FOCUS"].entries()) {
    const x = 676 + j * 124;
    ink.fillText(label, x, 96);
    for (let n = -5; n <= 5; n++) {
      const theta = n * 0.24;
      ink.fillRect(x + Math.sin(theta) * 57, 64 - Math.cos(theta) * 57, 2.8, 6);
    }
  }
  const stencilMap = new THREE.CanvasTexture(engraving);
  stencilMap.colorSpace = THREE.SRGBColorSpace;
  const stencil = new THREE.MeshBasicMaterial({
    map: stencilMap,
    transparent: true,
    depthWrite: false,
  });
  const keyMat = steel(0x384950, 0.52, 0.36);
  const backlight = new THREE.MeshStandardMaterial({
    color: 0xeff6c4,
    emissive: 0xff6a1c,
    emissiveIntensity: 1.7,
  });
  addBox(
    root,
    "amber instrument diffuser",
    [8.43, 0.036, 0.037],
    [0, 1.692, deskZ + 0.957],
    backlight,
    16,
  );
  for (const x of [-1.48, 1.48]) {
    addBox(
      root,
      "telephone patch panel",
      [1.28, 0.044, 0.68],
      [x, 1.795, deskZ + 0.17],
      black,
      16,
    );
    for (let j = 0; j < 8; j++)
      for (let k = 0; k < 5; k++)
        addBox(
          root,
          "translucent switch",
          [0.105, 0.03, 0.075],
          [x - 0.5 + j * 0.139, 1.834, deskZ - 0.08 + k * 0.123],
          (j * 5 + k * 3) % 7 < 2 ? backlight : keyMat,
          16,
        );
  }

  for (const x of [-2.8, 0, 2.8]) {
    addBox(
      root,
      "terminal keyboard",
      [1.18, 0.09, 0.43],
      [x, 1.81, deskZ + 0.55],
      black,
      16,
    );
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 12; c++)
        addBox(
          root,
          "keycap",
          [0.075, 0.025, 0.07],
          [x - 0.49 + c * 0.089, 1.87, deskZ + 0.413 + r * 0.092],
          keyMat,
          16,
        );
    const legendCanvas = document.createElement("canvas");
    legendCanvas.width = 576;
    legendCanvas.height = 192;
    const legendCtx = legendCanvas.getContext("2d")!;
    legendCtx.fillStyle = "rgba(0,0,0,0)";
    legendCtx.clearRect(0, 0, 576, 192);
    legendCtx.textAlign = "center";
    legendCtx.textBaseline = "middle";
    legendCtx.font = "bold 13px monospace";
    legendCtx.fillStyle = "#abc1b3";
    const keyLabels = [
      "ESC",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "0",
      "-",
      "TAB",
      "Q",
      "W",
      "E",
      "R",
      "T",
      "Y",
      "U",
      "I",
      "O",
      "P",
      "↵",
      "CTRL",
      "A",
      "S",
      "D",
      "F",
      "G",
      "H",
      "J",
      "K",
      "L",
      "RET",
      "RUN",
      "SHIFT",
      "Z",
      "X",
      "C",
      "V",
      "B",
      "N",
      "M",
      ".",
      "/",
      "SHIFT",
      "SPACE",
    ];
    for (let i = 0; i < keyLabels.length; i++) {
      const col = i % 12;
      const row = Math.floor(i / 12);
      legendCtx.fillText(keyLabels[i], 24 + col * 48, 24 + row * 48);
    }
    const legendTexture = new THREE.CanvasTexture(legendCanvas);
    legendTexture.colorSpace = THREE.SRGBColorSpace;
    const legends = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 0.344),
      new THREE.MeshBasicMaterial({
        map: legendTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.78,
        toneMapped: false,
      }),
    );
    legends.rotation.x = -Math.PI / 2;
    legends.position.set(x, 1.885, deskZ + 0.551);
    legends.userData.bankId = 16;
    root.add(legends);
    const shellBody = new THREE.Mesh(
      new RoundedBoxGeometry(1.42, 1.18, 0.89, 3, 0.069),
      dark,
    );
    shellBody.position.set(x, 2.42, deskZ - 0.415);
    shellBody.userData.bankId = 16;
    shellBody.userData.keepSeparate = true;
    shellBody.castShadow = true;
    shellBody.receiveShadow = true;
    root.add(shellBody);
    for (let i = 0; i < 18; i++) {
      addBox(
        root,
        "monitor heat slot",
        [0.007, 0.149, 0.016],
        [x - 0.599 + 0.014 * i, 2.06, deskZ + 0.032],
        black,
        16,
      );
      addBox(
        root,
        "vent crown",
        [0.99, 0.012, 0.018],
        [x, 3.012, deskZ - 0.75 + i * 0.03],
        black,
        16,
      );
    }
    // A steel yoke and broad foot plate carry each CRT above the console top.
    addBox(
      root,
      "monitor stand neck",
      [0.23, 0.16, 0.26],
      [x, 1.79, deskZ - 0.43],
      supportSteel,
      16,
    );
    const standFoot = new THREE.Mesh(
      new RoundedBoxGeometry(0.72, 0.065, 0.4, 3, 0.025),
      edge,
    );
    standFoot.position.set(x, 1.797, deskZ - 0.41);
    standFoot.castShadow = true;
    root.add(standFoot);
    // Rear heat exchanger, removable service cover and coax/power strain relief.
    addBox(
      root,
      "CRT rear service panel",
      [0.83, 0.52, 0.035],
      [x, 2.39, deskZ - 0.871],
      consoleFace,
      16,
    );
    for (let vent = 0; vent < 7; vent++) {
      addBox(
        root,
        "CRT rear cooling fin",
        [0.67, 0.018, 0.025],
        [x, 2.21 + vent * 0.055, deskZ - 0.895],
        edge,
        16,
      );
    }
    for (const side of [-1, 1]) {
      cylinder(
        root,
        0.022,
        0.022,
        0.014,
        [x + side * 0.38, 2.39, deskZ - 0.898],
        brass,
        8,
      ).rotation.x = Math.PI / 2;
    }
    addBox(
      root,
      "CRT line connector",
      [0.15, 0.12, 0.11],
      [x + 0.18, 1.92, deskZ - 0.88],
      brass,
      16,
    );
    const harness = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x + 0.18, 1.94, deskZ - 0.91),
      new THREE.Vector3(x + 0.23, 1.66, deskZ - 1.02),
      new THREE.Vector3(x + 0.18, 1.36, deskZ - 1.05),
      new THREE.Vector3(x + 0.26, 0.92, deskZ - 1.02),
      new THREE.Vector3(x + 0.2, -0.17, deskZ - 1.0),
    ]);
    const harnessMesh = new THREE.Mesh(
      new THREE.TubeGeometry(harness, 32, 0.028, 8, false),
      black,
    );
    root.add(harnessMesh);
    const bezel = new THREE.Mesh(
      new RoundedBoxGeometry(1.235, 0.8, 0.14, 3, 0.052),
      edge,
    );
    bezel.position.set(x, 2.53, deskZ + 0.046);
    bezel.userData.bankId = 16;
    bezel.userData.keepSeparate = true;
    root.add(bezel);
    addBox(
      root,
      "tube gasket",
      [1.114, 0.651, 0.03],
      [x, 2.55, deskZ + 0.114],
      black,
      16,
    );
    for (let j = 0; j < 3; j++)
      cylinder(
        root,
        0.043,
        0.047,
        0.07,
        [x + 0.28 + j * 0.113, 2.04, deskZ + 0.051],
        edge,
        16,
      ).rotation.x = Math.PI / 2;
    addBox(
      root,
      "standby lamp",
      [0.05, 0.026, 0.02],
      [x + 0.063, 2.043, deskZ + 0.04],
      amberGlass,
      16,
    );
    const legend = new THREE.Mesh(
      new THREE.PlaneGeometry(0.93, 0.119),
      stencil,
    );
    legend.position.set(x + 0.13, 2.039, deskZ + 0.048);
    legend.userData.bankId = 16;
    root.add(legend);
    for (let j = 0; j < 3; j++) {
      const nx = x + 0.28 + j * 0.113;
      cylinder(
        root,
        0.035,
        0.035,
        0.009,
        [nx, 2.04, deskZ + 0.088],
        nickel,
        24,
      ).rotation.x = turn;
      const theta = j * 1.18 - 0.91;
      addBox(
        root,
        "position notch",
        [0.004, 0.021, 0.003],
        [
          nx + 0.023 * Math.sin(theta),
          2.04 + 0.023 * Math.cos(theta),
          deskZ + 0.094,
        ],
        black,
        16,
      ).rotation.z = -theta;
    }
    const tube = new THREE.PlaneGeometry(1.08, 0.608, 32, 18);
    const coords = tube.attributes.position;
    for (let j = 0; j < coords.count; j++)
      coords.setZ(
        j,
        0.042 *
          (1 - Math.pow(coords.getX(j) / 0.54, 2)) *
          (1 - Math.pow(coords.getY(j) / 0.304, 2)),
      );

    tube.computeVertexNormals();
    const crt = new THREE.Mesh(tube, shellMat);
    crt.position.set(x, 2.55, deskZ + 0.132);
    crt.userData.bankId = 16;
    root.add(crt);
    const tubeGlass = new THREE.MeshPhysicalMaterial({
      color: 0x18333c,
      transparent: true,
      opacity: 0.012,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.12,
      clearcoatRoughness: 0.31,
      depthWrite: false,
    });
    const glassOverlay = new THREE.Mesh(tube.clone(), tubeGlass);
    glassOverlay.position.set(x, 2.55, deskZ + 0.139);
    glassOverlay.userData.bankId = 16;
    root.add(glassOverlay);
    // A raised selector tab, pair of knurled trim screws and recessed brand
    // badge make the cathode housing read as assembled equipment.
    for (const side of [-1, 1]) {
      const trimScrew = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12),
        brass,
      );
      trimScrew.rotation.x = Math.PI / 2;
      trimScrew.position.set(x + side * 0.567, 2.875, deskZ + 0.116);
      addBox(
        root,
        "screw slot",
        [0.022, 0.003, 0.002],
        [x + side * 0.567, 2.875, deskZ + 0.122],
        dark,
        16,
      ).rotation.z = side * 0.4;
      root.add(trimScrew);
    }
    const mark = new THREE.Mesh(
      new THREE.PlaneGeometry(0.37, 0.09),
      tagMaterials[x === 0 ? 12 : x < 0 ? 6 : 13],
    );
    mark.scale.setScalar(0.72);
    mark.position.set(x - 0.463, 1.897, deskZ + 0.046);
    root.add(mark);
  }
  // Telephones, binder trays, paper logs and tactile panel controls.
  for (const x of [-3.95, 3.95]) {
    addBox(
      root,
      "desk phone base",
      [0.5, 0.16, 0.76],
      [x, 1.82, deskZ + 0.53],
      black,
      16,
    );
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        cylinder(
          root,
          0.043,
          0.043,
          0.025,
          [x - 0.12 + c * 0.12, 1.92, deskZ + 0.55 + r * 0.12],
          r === 1 && c === 1 ? backlight : edge,
          10,
        );
    const handsetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x - 0.27, 2.03, deskZ + 0.27),
      new THREE.Vector3(x - 0.22, 2.11, deskZ + 0.27),
      new THREE.Vector3(x, 2.15, deskZ + 0.27),
      new THREE.Vector3(x + 0.22, 2.11, deskZ + 0.27),
      new THREE.Vector3(x + 0.27, 2.03, deskZ + 0.27),
    ]);
    const handset = new THREE.Mesh(
      new THREE.TubeGeometry(handsetCurve, 28, 0.043, 9, false),
      steel(0x151c1f, 0.29, 0.42),
    );
    handset.castShadow = true;
    root.add(handset);
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.071, 0.086, 0.085, 16),
        black,
      );
      cap.rotation.z = Math.PI / 2;
      cap.position.set(x + side * 0.253, 2.029, deskZ + 0.27);
      root.add(cap);
      cylinder(
        root,
        0.042,
        0.042,
        0.018,
        [x + side * 0.3, 2.029, deskZ + 0.27],
        brass,
        12,
      ).rotation.z = Math.PI / 2;
    }
    const cord = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x + 0.2, 2.05, deskZ + 0.27),
      new THREE.Vector3(x + 0.37, 1.98, deskZ + 0.31),
      new THREE.Vector3(x + 0.18, 1.91, deskZ + 0.35),
      new THREE.Vector3(x + 0.36, 1.89, deskZ + 0.47),
      new THREE.Vector3(x + 0.24, 1.89, deskZ + 0.61),
    ]);
    const cordMesh = new THREE.Mesh(
      new THREE.TubeGeometry(cord, 48, 0.012, 6, false),
      black,
    );
    root.add(cordMesh);
    addBox(
      root,
      "paper incident log",
      [0.54, 0.035, 0.72],
      [x, 1.81, deskZ - 0.25],
      steel(0xc6b894, 0.88, 0.05),
      16,
    );
    const paperCanvas = document.createElement("canvas");
    paperCanvas.width = 320;
    paperCanvas.height = 400;
    const paperCtx = paperCanvas.getContext("2d")!;
    paperCtx.fillStyle = "#b9ad8f";
    paperCtx.fillRect(0, 0, 320, 400);
    paperCtx.fillStyle = "#394044";
    paperCtx.font = "bold 19px monospace";
    paperCtx.fillText("SHIFT LOG / 04", 20, 37);
    paperCtx.strokeStyle = "#727d78";
    paperCtx.lineWidth = 2;
    for (let line = 0; line < 13; line++) {
      const y = 76 + line * 22;
      paperCtx.beginPath();
      paperCtx.moveTo(18, y);
      paperCtx.lineTo(line % 3 === 0 ? 255 : 291, y);
      paperCtx.stroke();
    }
    paperCtx.fillStyle = "#804c32";
    paperCtx.font = "bold 17px monospace";
    paperCtx.fillText("NIGHT OPS", 20, 370);
    const sheetMaterial = new THREE.MeshStandardMaterial({
      map: new THREE.CanvasTexture(paperCanvas),
      roughness: 0.92,
      metalness: 0,
    });
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.65),
      sheetMaterial,
    );
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set(x, 1.833, deskZ - 0.25);
    sheet.userData.bankId = 16;
    root.add(sheet);
    const clip = new THREE.Mesh(
      new RoundedBoxGeometry(0.11, 0.025, 0.055, 2, 0.01),
      brass,
    );
    clip.position.set(x, 1.85, deskZ + 0.02);
    root.add(clip);
  }
  // Removable archive media and their write-protect tabs.
  const labelPaper = steel(0xbbad92, 0.88, 0.04);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const disk = new THREE.Group();
      disk.position.set(
        side * (1.52 + i * 0.063),
        1.781 + i * 0.021,
        deskZ - 0.481 + i * 0.068,
      );
      disk.rotation.y = side * (i * 0.14 - 0.12);
      root.add(disk);
      addBox(
        disk,
        "archive disk",
        [0.34, 0.018, 0.33],
        [0, 0, 0],
        i === 2 ? edge : black,
        16,
      );
      addBox(
        disk,
        "write protect",
        [0.026, 0.004, 0.029],
        [0.13, 0.01, 0.11],
        dark,
        16,
      );
      addBox(
        disk,
        "stainless shutter",
        [0.142, 0.003, 0.097],
        [0, 0.01, -0.114],
        nickel,
        16,
      );
      addBox(
        disk,
        "index aperture",
        [0.039, 0.003, 0.077],
        [-0.031, 0.012, -0.11],
        black,
        16,
      );
      addBox(
        disk,
        "adhesive label",
        [0.245, 0.004, 0.153],
        [0, 0.01, 0.077],
        labelPaper,
        16,
      );
      for (let j = 0; j < 3; j++)
        addBox(
          disk,
          "ruled media label",
          [0.218, j === 0 ? 0.0008 : 0.0004, j === 0 ? 0.018 : 0.003],
          [0, 0.0125, 0.029 + j * 0.044],
          j === 0 ? brass : edge,
          16,
        );
    }
  }
  // Rear switchboard and airflow path are visible when the visitor circles
  // the console. Four working fan cages sit in a shared replaceable panel.
  addBox(
    root,
    "console rear distribution spine",
    [7.72, 0.21, 0.09],
    [0, 1.32, deskZ - 0.91],
    consoleFrame,
    16,
  );
  addBox(
    root,
    "console rear lower cable raceway",
    [8.05, 0.19, 0.13],
    [0, 0.62, deskZ - 0.93],
    black,
    16,
  );
  addBox(
    root,
    "console rear upper cable raceway",
    [7.82, 0.11, 0.1],
    [0, 1.55, deskZ - 0.92],
    black,
    16,
  );
  for (const x of [-2.7, -0.9, 0.9, 2.7]) {
    const fanRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.022, 8, 24),
      edge,
    );
    fanRim.position.set(x, 1.03, deskZ - 0.974);
    root.add(fanRim);
    cylinder(
      root,
      0.042,
      0.042,
      0.028,
      [x, 1.03, deskZ - 0.981],
      brass,
      12,
    ).rotation.x = Math.PI / 2;
    for (let vane = 0; vane < 5; vane++) {
      const angle = (vane * Math.PI * 2) / 5;
      const fin = new THREE.Mesh(
        new RoundedBoxGeometry(0.025, 0.12, 0.018, 2, 0.008),
        edge,
      );
      fin.position.set(
        x + Math.cos(angle) * 0.08,
        1.03 + Math.sin(angle) * 0.08,
        deskZ - 0.986,
      );
      fin.rotation.z = angle + Math.PI / 2;
      root.add(fin);
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = -3.35 + i * 0.61;
    addBox(
      root,
      "rear power connector",
      [0.2, 0.13, 0.1],
      [x, 0.84, deskZ - 0.96],
      i % 3 === 0 ? brass : edge,
      16,
    );
    for (let pin = 0; pin < 3; pin++)
      cylinder(
        root,
        0.012,
        0.012,
        0.015,
        [x - 0.045 + pin * 0.045, 0.84, deskZ - 1.017],
        black,
        8,
      ).rotation.x = Math.PI / 2;
  }
  const rearHarness = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.6, 0.51, deskZ - 1.04),
    new THREE.Vector3(-2.4, 0.35, deskZ - 1.08),
    new THREE.Vector3(-1.2, 0.39, deskZ - 1.08),
    new THREE.Vector3(0, 0.32, deskZ - 1.08),
    new THREE.Vector3(1.2, 0.39, deskZ - 1.08),
    new THREE.Vector3(2.4, 0.35, deskZ - 1.08),
    new THREE.Vector3(3.6, 0.51, deskZ - 1.04),
  ]);
  root.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(rearHarness, 64, 0.035, 8, false),
      black,
    ),
  );
  // Operator chairs with polished bent-tube frames and worn upholstery.
  for (const x of [-1.94, 1.94]) {
    const upholstery = steel(0x202a2c, 0.94, 0.04);
    const seat = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.34, 0.12, 4, 8),
      upholstery,
    );
    seat.scale.set(1, 0.34, 1.13);
    seat.position.set(x, 0.87, deskZ + 2.15);
    root.add(seat);
    const backPad = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.48, 4, 8),
      upholstery,
    );
    backPad.scale.set(1, 0.82, 0.34);
    backPad.position.set(x, 1.38, deskZ + 2.47);
    backPad.rotation.x = -0.12;
    root.add(backPad);
    cylinder(root, 0.045, 0.045, 0.78, [x, 0.42, deskZ + 2.15], edge, 10);
    cylinder(root, 0.065, 0.09, 0.22, [x, -0.05, deskZ + 2.15], black, 12);
    for (const sign of [-1, 1])
      addBox(
        root,
        "chair back support",
        [0.038, 0.44, 0.04],
        [x + 0.17 * sign, 1.06, deskZ + 2.54],
        edge,
      );
    for (const side of [-1, 1]) {
      cylinder(
        root,
        0.035,
        0.035,
        0.38,
        [x + side * 0.4, 1.03, deskZ + 2.17],
        edge,
        8,
      );
      addBox(
        root,
        "chair arm pad",
        [0.13, 0.09, 0.42],
        [x + side * 0.4, 1.22, deskZ + 2.17],
        upholstery,
      );
    }
    for (let a = 0; a < 5; a++) {
      const theta = (a * Math.PI * 2) / 5;
      addBox(
        root,
        "chair caster spoke",
        [0.46, 0.055, 0.07],
        [
          x + Math.cos(theta) * 0.24,
          0.04,
          deskZ + 2.15 + Math.sin(theta) * 0.24,
        ],
        edge,
      ).rotation.y = -theta;
      cylinder(
        root,
        0.114,
        0.114,
        0.12,
        [
          x + Math.cos(theta) * 0.4,
          -0.088,
          deskZ + 2.15 + Math.sin(theta) * 0.4,
        ],
        black,
      ).rotation.z = Math.PI / 2;
    }
  }
  // Glass partition at the staff entrance: slim steel frames and a real view through it.
  const partitionGlass = new THREE.MeshStandardMaterial({
    color: 0x73aab0,
    roughness: 0.12,
    metalness: 0.32,
    transparent: true,
    opacity: 0.09,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const x = side * 9.95;
    addBox(
      root,
      "glass partition top rail",
      [0.08, 0.08, 10],
      [x, 2.65, -17],
      edge,
    );
    addBox(
      root,
      "glass partition bottom rail",
      [0.08, 0.08, 10],
      [x, 0.18, -17],
      edge,
    );
    for (let z = -22; z <= -12; z += 2)
      addBox(root, "partition mullion", [0.09, 2.5, 0.08], [x, 1.4, z], edge);
    for (let z = -21.5; z < -12; z += 2) {
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2.42),
        partitionGlass,
      );
      p.rotation.y = Math.PI / 2;
      p.position.set(x, 1.41, z);
      root.add(p);
    }
  }
  // Maintenance kiosks near column ends. Equipment has coherent service access,
  // labels, vents, feet, tiny LEDs and exposed conduit drops.
  const kioskPositions: [number, number][] = [
    [-8, -4],
    [8, -4],
    [-8, -14],
    [8, -14],
    [-8, -22],
    [8, -22],
  ];
  kioskPositions.forEach(([x, z], i) => {
    addBox(
      root,
      "maintenance equipment cabinet",
      [1.22, 2.35, 0.92],
      [x, 1.175, z],
      dark,
      17 + i,
    );
    addBox(
      root,
      "cabinet door inset",
      [1.02, 1.94, 0.05],
      [x, 1.2, z + 0.485],
      black,
      17 + i,
    );
    addBox(
      root,
      "cabinet equipment label",
      [0.56, 0.12, 0.018],
      [x, 2.03, z + 0.518],
      brass,
      17 + i,
    );
    for (let r = 0; r < 9; r++)
      addBox(
        root,
        "cabinet ventilation slots",
        [0.58, 0.025, 0.018],
        [x, 1.68 - r * 0.087, z + 0.523],
        edge,
        17 + i,
      );
    for (let k = 0; k < 3; k++) {
      const led = new THREE.MeshStandardMaterial({
        color: [0x65d2bd, 0xb08c55, 0x7995a0][k],
        emissive: [0x178872, 0x62410e, 0x1c3b48][k],
        emissiveIntensity: 0.8,
      });
      cylinder(
        root,
        0.035,
        0.035,
        0.028,
        [x - 0.37 + k * 0.15, 2.21, z + 0.529],
        led,
        8,
      ).rotation.x = Math.PI / 2;
    }
    addBox(root, "cabinet toe kick", [1.32, 0.18, 0.98], [x, 0.13, z], black);
    for (const dx of [-0.45, 0.45])
      cylinder(root, 0.055, 0.055, 0.14, [x + dx, 0.05, z], edge, 10);
    addBox(
      root,
      "cabinet conduit drop",
      [0.13, 0.18, 0.22],
      [x + 0.72, 0.25, z],
      brass,
    );
  });
  // Suspended address boards identify live technical areas with etched type.
  for (let i = 0; i < 3; i++) {
    const z = -1 - i * 5.2;
    for (const x of [-1.12, 1.12]) {
      cylinder(root, 0.012, 0.012, 1.84, [x, 7.13, z], nickel, 8);
      addBox(
        root,
        "ceramic lamp socket",
        [0.122, 0.123, 0.171],
        [x, 6.11, z],
        dark,
      );
    }
    addBox(root, "reflector hood", [2.48, 0.092, 0.41], [0, 6.236, z], dark);
    for (const side of [-1, 1])
      cylinder(
        root,
        0.029,
        0.029,
        2.22,
        [0, 6.112, z + side * 0.069],
        sodium,
        12,
      ).rotation.z = turn;
    addBox(root, "reflector lining", [2.39, 0.02, 0.36], [0, 6.18, z], brass);
  }

  // Selected contact patches and diffuse fill retain legibility under the
  // glass while keeping a restrained industrial palette.
  const ambient = new THREE.HemisphereLight(0x99ccff, 0x383139, 0.54);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0x9bbfc8, 0.68);
  key.position.set(-5, 9, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -16;
  key.shadow.camera.right = 16;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -12;
  scene.add(key);
  const backWarm = new THREE.PointLight(0xff8254, 28, 35, 1.9);
  backWarm.position.set(0, 6.5, -23);
  scene.add(backWarm);
  const entryCool = new THREE.PointLight(0x3eafc3, 18, 27, 2.0);
  entryCool.position.set(0, 6, 7);
  scene.add(entryCool);
  for (const side of [-1, 1]) {
    const rail = new THREE.PointLight(0x3da5bc, 9, 23, 2.0);
    rail.position.set(side * 8.8, 6, -10);
    scene.add(rail);
  }
  const taskLight = new THREE.PointLight(0xffc899, 32, 10, 1.8);
  taskLight.position.set(-2.1, 4.85, -4.45);
  scene.add(taskLight);
  const spillLight = new THREE.PointLight(0x86caff, 40, 12, 1.8);
  spillLight.position.set(2.5, 3.4, -3.3);
  scene.add(spillLight);
  // Dust motes are bounded, faint, and grouped in the high light cone.
  const dustGeo = new THREE.BufferGeometry(),
    dustCount = 180,
    dustPos = new Float32Array(dustCount * 3),
    dustSeed = new Float32Array(dustCount * 3);
  let seed = 1985;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < dustCount; i++) {
    dustSeed[i * 3] = rand();
    dustSeed[i * 3 + 1] = rand();
    dustSeed[i * 3 + 2] = rand();
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xc2d8d1,
      size: 0.024,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  scene.add(dust);

  // Contact darkness keeps every tower visibly planted on the raised floor.
  const aoCanvas = document.createElement("canvas");
  aoCanvas.width = 128;
  aoCanvas.height = 128;
  const aoCtx = aoCanvas.getContext("2d")!;
  const grad = aoCtx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,.72)");
  grad.addColorStop(0.48, "rgba(0,0,0,.38)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  aoCtx.fillStyle = grad;
  aoCtx.fillRect(0, 0, 128, 128);
  const aoMap = new THREE.CanvasTexture(aoCanvas);
  const aoMat = new THREE.MeshBasicMaterial({
    map: aoMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.82,
    toneMapped: false,
  });
  for (const x of [-3.55, -1.2, 1.2, 3.55, -1.94, 1.94]) {
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), aoMat);
    shade.rotation.x = -Math.PI / 2;
    shade.position.set(x, -0.19, Math.abs(x) === 1.94 ? -4.95 : -7.1);
    root.add(shade);
  }
  for (const col of columns) {
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.96), aoMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(col.group.position.x, -0.194, col.group.position.z);
    halo.renderOrder = 1;
    root.add(halo);
  }

  const effectColor: Record<string, number> = {
    normal: 0x63d8e6,
    incoming: 0x70c9e1,
    pirate: 0xd69ad8,
    cookie: 0x3e9de1,
    zero: 0xe13f35,
    rabbit: 0xe13d36,
    flu: 0xffd177,
    trace: 0xffaa63,
    gpi: 0xff4e4b,
    fsi: 0xd949b9,
    corrupt: 0xf15935,
    kernel: 0xff4b30,
    shutdown: 0x74231f,
    antivirus: 0x8ad4cf,
    isolate: 0xf1b955,
    recover: 0x70d9bd,
    congestion: 0xf0833b,
    saturation: 0xf03b34,
  };
  const fireFog = new THREE.Color(0x4c1511);
  const cyan = new THREE.Color(0x62cdff),
    red = new THREE.Color(0xff3725);
  scene.userData.cleanup = () => {
    // The renderer owns materials, including the deck shader.
    mirror.getRenderTarget().dispose();
    for (const map of displays.panels) map.dispose();
    boxGeometries.clear();
    cylinderGeometries.clear();
  };
  function update(
    s: State,
    t: number,
    opts: Options,
    cam: THREE.PerspectiveCamera,
    focus: number,
  ) {
    displays.update(s, t, opts, focus);

    dust.visible = !opts.reduced && opts.quality >= 2;
    const failure = s.phase >= 11 ? Math.min(1, (s.time - 330) / 24) : 0;
    shellMat.color.setScalar(Math.max(0.015, 1 - failure * 1.3) * 1.43);
    frost.emissiveIntensity = 0.94 - failure * 0.9;
    sodium.color
      .setRGB(3.2, 1.36, 0.39)
      .lerp(red, THREE.MathUtils.smoothstep(s.time, 240, 300))
      .multiplyScalar(1 - failure * 0.92);
    tube.color
      .setRGB(3.2, 3.55, 3.75)
      .lerp(red, THREE.MathUtils.smoothstep(s.time, 240, 300))
      .multiplyScalar(1 - failure * 0.985);
    overhead.intensity = 30 * (1 - failure);
    backlight.emissiveIntensity = 1.65 * (1 - failure);
    amberPane.emissiveIntensity = 0.68 * (1 - failure);
    key.intensity = 1.08 * (1 - failure);
    scene.environmentIntensity = 0.42 * (1 - 0.9 * failure);
    dustGeo.setDrawRange(0, Math.min(dustCount, opts.quality * 55));
    const redWash = s.phase >= 8 ? Math.min(1, (s.time - 240) / 60) : 0;

    for (const col of columns) {
      const sub = s.sections[col.section],
        hue = effectColor[sub?.effect ?? "normal"] ?? 0x63d8e6;
      const amp = sub?.offline
        ? 0.22
        : 0.65 + Math.min(1, sub.level / 100) * 0.75;
      col.indicator.color.setHex(sub?.offline ? 0x371411 : hue);
      col.indicator.emissive.setHex(sub?.offline ? 0x8d1712 : hue);
      col.indicator.emissiveIntensity = sub?.offline ? 1.5 : 1.0 + amp * 0.9;
      const severe = [
        "rabbit",
        "zero",
        "gpi",
        "fsi",
        "corrupt",
        "kernel",
        "saturation",
        "shutdown",
      ].includes(sub.effect);
      const heat = Math.min(1, redWash * 0.94 + (severe ? 0.69 : 0));
      const u = col.glass.uniforms;
      u.tint.value.copy(cyan).lerp(red, heat);
      u.alarm.value = heat;
      u.detail.value = opts.quality;
      u.flux.value = sub.offline
        ? 0.015
        : (0.91 + 0.1 * Math.cos(col.section * 2.7)) *
          (opts.steady || opts.reduced
            ? 1
            : 0.97 + 0.03 * Math.sin(t * 2.1 + col.section * 4));
      col.lit.emissive.copy(u.tint.value);
      col.lit.emissiveIntensity = 0.64 * u.flux.value;
    }
    taskLight.color.setHex(0xffc899).lerp(red, redWash);
    taskLight.intensity = 34 * (1 - failure * 0.94);
    spillLight.color.copy(cyan).lerp(red, redWash);
    spillLight.intensity = 33 * (1 - failure * 0.93);
    atmosphericFog.color
      .setHex(0x263449)
      .lerp(fireFog, redWash)
      .multiplyScalar(1 - failure * 0.9);
    floorLight(opts.quality, redWash, failure);
    const warm = s.phase >= 10 ? 0.02 : s.phase >= 5 ? 0.48 : 1;
    backWarm.intensity = 28 * warm;
    entryCool.intensity = 18 * (s.phase >= 10 ? 0.12 : 1);
    atmosphericFog.density =
      s.phase >= 10 ? 0.027 : s.phase >= 8 ? 0.021 : 0.018;
    const positions = dustGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      const a = dustSeed[i * 3],
        b = dustSeed[i * 3 + 1],
        c = dustSeed[i * 3 + 2];
      positions.setXYZ(
        i,
        -10 + 20 * a,
        0.5 + 6.5 * ((b + t * (0.008 + c * 0.012)) % 1),
        -25 + 34 * c,
      );
    }
    positions.needsUpdate = true;
  }
  // Batch cabinet hardware across banks. Keep the owner of each triangle
  // on the CPU for picking, without splitting each material into 15 draws.
  root.updateMatrixWorld(true);

  const candidates: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) candidates.push(object);
  });
  const batches = new Map<
    string,
    {
      material: THREE.Material;
      geometries: THREE.BufferGeometry[];
      bankId?: number;
      owners: number[];
    }
  >();
  for (const mesh of candidates) {
    if (
      mesh.userData.keepSeparate ||
      mesh === mirror ||
      Array.isArray(mesh.material) ||
      (mesh.material.transparent && mesh.material !== aoMat)
    )
      continue;
    const bankId = mesh.userData.bankId as number | undefined;
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    const key =
      mesh.material.uuid +
      ":" +
      (bankId !== undefined && bankId < 15 ? "columns" : (bankId ?? "hall")) +
      (geometry.index ? ":indexed" : ":flat");
    let batch = batches.get(key);
    if (!batch) {
      batch = { material: mesh.material, geometries: [], bankId, owners: [] };
      batches.set(key, batch);
    }
    if (bankId !== undefined && bankId < 15) batch.owners.push(bankId);
    batch.geometries.push(geometry);
    mesh.removeFromParent();
  }
  for (const batch of batches.values()) {
    const merged = mergeGeometries(batch.geometries, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, batch.material);
    mesh.name = "merged static hall architecture";
    if (batch.bankId !== undefined) mesh.userData.bankId = batch.bankId;
    if (batch.owners.length && batch.owners.some((id) => id !== batch.bankId)) {
      const triangles = (g: THREE.BufferGeometry) =>
        (g.index?.count ?? g.attributes.position.count) / 3;
      const owners = new Uint8Array(triangles(merged));
      let start = 0;
      batch.geometries.forEach((geo, i) => {
        const end = start + triangles(geo);
        owners.fill(batch.owners[i], start, end);
        start = end;
      });
      mesh.userData.owners = owners;
    }
    if (batch.material === aoMat) mesh.renderOrder = 1;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  return { scene, update, centers };
}

/** Footprint collision for the grounded hall controls. */
export function blocked(x: number, z: number): boolean {
  if (Math.abs(x) > 10.2 || z > 7.2 || z < -24.7) return true;
  // The paired columns have individually bounded, serviceable bases.
  for (const bx of [-4.75, -3.4, 3.4, 4.75])
    for (let row = 0; row < 8; row++) {
      const bz = -2.5 - row * 3;
      if (row === 7 && bx > 0) continue;
      const dx = x - bx + (row === 7 ? 1.6 : 0),
        dz = z - bz;
      if (Math.abs(dx) < 0.95 && Math.abs(dz) < 0.86) return true;
    }
  // Console island and operator chairs, approached from the front aisle.
  if (Math.abs(x) < 4.5 && z > -8.1 && z < -6.1) return true;
  for (const cx of [-1.94, 1.94])
    if (Math.hypot(x - cx, z + 4.95) < 0.58) return true;
  // Maintenance cabinets along both perimeter service routes.
  for (const cx of [-8, 8])
    for (const cz of [-4, -14, -22])
      if (Math.abs(x - cx) < 0.86 && Math.abs(z - cz) < 0.68) return true;
  return false;
}
