import * as T from "three";
import { drawGlyph } from "./displays.ts";
import { bankNames, type Effect, type State, type Options } from "./model.ts";
import { entries } from "./simulation.ts";
import { effects } from "./panels.ts";

const W = 1280,
  H = 720;
const gold = "#ffd182",
  mint = "#bde6b4",
  red = "#ff6b4d";
const eventOrder: Effect[] = [
  "normal",
  "incoming",
  "pirate",
  "cookie",
  "zero",
  "rabbit",
  "flu",
  "trace",
  "gpi",
  "corrupt",
  "kernel",
  "shutdown",
];
const unit = (v: number) => Math.min(1, Math.max(0, v));
export function videoWall(scene: T.Scene) {
  const screen = scene.getObjectByName("Video wall") as T.Mesh;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d", { alpha: false })!;
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  screen.material = new T.MeshBasicMaterial({ map: tex });
  const spill = new T.PointLight(0x87cfff, 20, 24, 1.6);
  spill.position.set(0.7, 3.9, -21);
  scene.add(spill);
  const alarm = new T.PointLight(0xff2018, 0, 22, 1.45);
  alarm.position.set(0, 4, -5);
  scene.add(alarm);
  function text(str: string, x: number, y: number, size = 19, color = gold) {
    c.fillStyle = color;
    c.font = "bold " + size + "px monospace";
    c.fillText(str, x, y);
  }
  function rect(x: number, y: number, w: number, h: number, fill: string) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  }
  function glyph(e: Effect, t: number, x: number, y: number, size: number) {
    c.save();
    c.translate(x - size / 2, y - size / 2);
    c.scale(size / 256, size / 256);
    drawGlyph(c, e, t);
    c.restore();
  }
  function grid(s: State, t: number) {
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 15; i++) {
        const p = s.sections[i],
          x = 14 + i * 84,
          y = 88 + j * 60;
        const hot = p.level > 0 && j * 9 < p.level;
        const hue = p.offline
          ? "#494043"
          : hot
            ? "#e32914"
            : i % 3
              ? "#9fc679"
              : "#f6b25a";
        const k = Math.sin(t * 1.5 + i * 2 + j * 6);
        c.globalAlpha = p.offline ? 0.21 : 0.36 + 0.08 * k;
        rect(x, y, 72, 48, hue);
        c.globalAlpha = 0.65;
        rect(x + 5, y + 3, 60, 40, "#01060a");
        c.globalAlpha = 0.9;
        text(
          String(3500 + 32 * j + i),
          x + 8,
          y + 18,
          14,
          hot ? "#ffbc8e" : mint,
        );
        for (let n = 0; n < 4; n++)
          rect(
            x + 7,
            y + 22 + 5 * n,
            20 + 21 * Math.abs(Math.sin(n + i + t + j)),
            2,
            hue,
          );
        c.globalAlpha = 1;
      }
  }
  // A miniature perspective projection rendered ONLY on the video wall.
  function listing(s: State, t: number) {
    rect(0, 68, W, 580, "#040a21");
    for (let i = 12; i >= 0; i--) {
      const z = 1 + ((i * 2.5 + 32.5 - ((t * 1.8) % 32.5)) % 32.5);
      const scale = 4 / (z + 2);
      for (const sign of [-1, 1]) {
        const w = 330 * scale,
          h = 760 * scale,
          x = 640 + sign * 570 * scale - w / 2,
          y = 348 - 260 * scale;
        c.save();
        c.translate(x, y);
        c.transform(1, sign * 0.09, 0, 1, 0, 0);
        rect(0, 0, w, h, "#308cef52");
        c.strokeStyle = "#86ddff";
        c.strokeRect(0, 0, w, h);
        for (let j = 0; j < 18; j++)
          text(
            entries[(j + i) % entries.length].path.split("/").pop()!,
            7 * scale,
            (j + 1) * 38 * scale,
            19 * scale,
            "#b9e4ff",
          );
        c.restore();
      }
    }
    rect(330, 200, 620, 305, "#070423ed");
    text("WORKSPACE   /   RECYCLE INDEX", 358, 242, 27, "#c0a8ff");
    entries
      .filter((e) => e.path.endsWith(".garbage"))
      .forEach((e, i) => {
        if (i === Math.floor(t * 0.5) % 4)
          rect(350, 256 + i * 39, 574, 38, "#773cca");
        text(e.path, 366, 282 + i * 39, 23, "#cfeaff");
      });
    text(
      "EVIDENCE  " +
        Math.floor(s.evidence) +
        "%    " +
        (s.relay ? "FINCH • RELAY" : "LINK 01"),
      365,
      466,
      22,
    );
    rect(350, 480, s.evidence * 5.6, 5, mint);
  }
  function bunny(x: number, y: number, f: number, n: number) {
    c.save();
    c.translate(x, y);
    c.rotate(0.09 * Math.sin(f));
    c.scale(n, n);
    c.fillStyle = "#100615";
    c.fillRect(-24, -19, 48, 36);
    c.fillStyle = "#ff543d";
    for (const side of [-1, 1]) {
      c.beginPath();
      c.ellipse(side * 11, -23, 5, 20, side * 0.24 + Math.cos(f) * 0.09, 0, 7);
      c.fill();
    }
    c.beginPath();
    c.ellipse(0, 1, 20, 15, 0, 0, 7);
    c.fill();
    rect(-10, -4, 5, 6, "#fff6da");
    rect(5, -4, 5, 6, "#fff6da");
    rect(-3, 4, 6, 4, "#17080c");
    c.restore();
  }
  function takeover(e: Effect, s: State, t: number, age: number) {
    const p = unit(age / 22);
    if (e === "corrupt") {
      listing(s, t);
      return;
    }
    if (e === "normal") return;
    if (e === "rabbit" || e === "flu") {
      const count =
        e === "rabbit"
          ? 1 + Math.floor(131 * p * p)
          : Math.floor(132 * (1 - p));
      for (let i = 0; i < count; i++) {
        const j = (i * 29 + 61) % 132;
        bunny(
          48 + (j % 17) * 74,
          137 + Math.floor(j / 17) * 65 + Math.sin(i + t * 4) * 7,
          i + t * 4,
          1.08,
        );
      }
      if (e === "flu") {
        const x = ((age * 150) % 1550) - 100;
        const g = c.createLinearGradient(x - 365, 0, x, 0);
        g.addColorStop(0, "#26d59000");
        g.addColorStop(1, "#38e4c2a8");
        c.fillStyle = g;
        c.fillRect(x - 365, 78, 365, 562);
        rect(x, 80, 4, 550, "#ccffdf");
        glyph(e, t, x, 338, 300);
      }
    } else if (e === "gpi" || e === "fsi" || e === "incoming") {
      rect(0, 73, W, 565, "#00091ada");
      const n = e === "incoming" ? 9 : 74;
      for (let i = 0; i < n; i++) {
        const a = 2.4 * i,
          x = 640 + 580 * Math.cos(a),
          y = 350 + 258 * Math.sin(a),
          q = (i * 0.317 + t * 0.39) % 1;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(640, 353);
        c.strokeStyle = i % 2 ? "#bd6859aa" : "#75e8efaa";
        c.stroke();
        rect(
          x * (1 - q) + 640 * q,
          y * (1 - q) + 353 * q,
          8,
          7,
          i % 2 ? red : mint,
        );
        text("L" + (100 + i), x - 18, y, 16);
      }
      rect(469, 263, 342, 180, "#071021");
      text(n > 10 ? "GPI / FSI" : "RELAY", 507, 348, 46, mint);
      text(s.sessions + " CARRIERS", 530, 398, 25);
    } else if (e === "shutdown") {
      for (let j = 0; j < 72; j++) {
        const v = Math.sin(87.1 * j + t * 0.8);
        rect(0, 77 + j * 8, W, 9, v > 0.73 ? "#ad161bc2" : "#10040999");
      }
      rect(175, 280, 930, 135, "#0c0105");
      text(
        "SYSTEM HALT   /   " +
          s.sections.filter((x) => x.offline).length +
          " BANKS OFFLINE",
        208,
        362,
        46,
        red,
      );
    } else {
      rect(372, 98, 536, 505, "#010912ed");
      c.shadowColor = e === "cookie" ? "#17c9ff" : red;
      c.shadowBlur = 15;
      glyph(e, t, 640, 325, 538);
      c.shadowBlur = 0;
      if (e === "cookie") text("TYPE COOKIE TO FEED", 459, 568, 30);
    }
  }
  let previous = "";
  return {
    update(s: State, t: number, o: Options, focus: number) {
      const section = s.sections[focus],
        preferred = eventOrder[s.phase];
      const hit =
        s.mode === "explore"
          ? section
          : s.sections.find((x) => x.effect === preferred);
      const e = s.phase === 11 ? "shutdown" : (hit?.effect ?? "normal");
      const age =
        s.mode === "explore" ? Math.max(0, t - (hit?.since || 0)) : s.elapsed;
      const f = o.reduced ? 0 : o.steady ? t * 0.38 : t;
      const key = [
        s.mode,
        e,
        focus,
        Math.floor(t * 10),
        s.decisions,
        s.phase,
      ].join("/");
      if (previous === key) return;
      previous = key;
      const failure = s.phase >= 11 ? unit(age / 24) : 0;
      alarm.intensity =
        (s.phase >= 10 ? 64 : s.phase >= 8 ? 28 : s.phase >= 4 ? 10 : 0) *
        (1 - failure * 0.88);
      spill.color.set(s.phase >= 8 ? 0xff3623 : 0x7dc8ff);
      spill.intensity = (s.phase >= 8 ? 54 : 17) * (1 - failure);
      rect(0, 0, W, H, "#04090e");
      grid(s, f);
      takeover(e, s, f, age);
      rect(0, 0, W, 70, "#061016");
      text("SYSTEM COMMAND SHELL", 27, 47, 34, mint);
      text(
        e === "normal" ? "ELLINGSON   /   GIBSON 04" : effects[e].toUpperCase(),
        745,
        46,
        29,
        e === "normal" ? gold : red,
      );
      rect(15, 68, 1250, 2, mint);
      rect(0, 644, W, 76, "#061016");
      text(
        "CPU " +
          Math.round(s.cpu) +
          "%   FREE " +
          Math.round(s.memory) +
          "%   CORE " +
          Math.round(s.health) +
          "%   BALLAST " +
          s.tanker.toUpperCase(),
        26,
        690,
        26,
      );
      text(bankNames[focus]?.toUpperCase() || "AUTO", 980, 688, 22, mint);
      for (let j = 0; j < H; j += 4) rect(0, j, W, 1, "#00000044");
      for (const x of [320, 640, 960]) rect(x, 0, 3, H, "#00000090");
      rect(0, 360, W, 3, "#00000090");
      if (failure > 0.6)
        rect(0, 0, W, H, "rgba(0,0,0," + unit((failure - 0.6) * 2.5) + ")");
      tex.needsUpdate = true;
    },
  };
}
