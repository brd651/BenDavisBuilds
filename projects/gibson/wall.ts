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
  const rabbitRows = [
    "....dd....dd....",
    "...dCCd..dCCd...",
    "...dCpd..dpCd...",
    "...dCpd..dpCd...",
    "...dCpd..dpCd...",
    "....dCCddCCd....",
    "...dCCCCCCCCd...",
    "..dCCWWCCWWCCd..",
    "..dCCWKCCKWCCd..",
    "..dCCccWWccCCd..",
    "...dCCCWWCCCd...",
    "....dCCCCCCd.dd.",
    "...dCCWWWWCCdWWd",
    "...dCCWWWWCCdWd.",
    "....dCWWWWCCdd..",
    "..ddCCddddCCdd..",
    ".dcccCd..dCcccd.",
    "..dddd....dddd..",
  ];
  const rabbitPalettes = [
    {
      d: "#220810",
      C: "#fa4c3b",
      W: "#fff1d1",
      K: "#270811",
      p: "#ffaaa1",
      c: "#ff9575",
    },
    {
      d: "#210a14",
      C: "#f45b52",
      W: "#f8f3dc",
      K: "#210811",
      p: "#ffbbc0",
      c: "#ff9c9c",
    },
    {
      d: "#251018",
      C: "#e93f35",
      W: "#fff5dd",
      K: "#220810",
      p: "#ee9cab",
      c: "#ff8168",
    },
    {
      d: "#190c1a",
      C: "#ef626b",
      W: "#fff0d7",
      K: "#1d0a18",
      p: "#d9a0d2",
      c: "#ff9d9e",
    },
  ];
  const rabbitSprites = rabbitPalettes.map((palette, variant) =>
    [0, 1].map((pose) => {
      const sprite = document.createElement("canvas");
      sprite.width = 56;
      sprite.height = 68;
      const q = sprite.getContext("2d")!;
      for (let row = 0; row < rabbitRows.length; row++) {
        const line = rabbitRows[row]!;
        for (let col = 0; col < line.length; col++) {
          const ch = line[col] ?? ".";
          if (ch === ".") continue;
          q.fillStyle = palette[ch as keyof typeof palette] ?? palette.C;
          const twitch = pose && row < 4 && col < 7 ? 4 - row : 0;
          q.fillRect(3 + col * 3 + twitch, 3 + row * 3, 3, 3);
        }
      }
      // Tiny cut-glass cuff and a unique cheek glint distinguish the copies.
      q.fillStyle = ["#ffd179", "#8df2ed", "#c29dff", "#a9e4a7"][variant]!;
      q.fillRect(23 + (variant % 3), 39, 4, 3);
      q.fillRect(36, 30 + (variant % 2), 3, 3);
      return sprite;
    }),
  );
  function bunny(
    x: number,
    y: number,
    f: number,
    n: number,
    variant = 0,
    clean = false,
  ) {
    c.save();
    c.translate(x, y);
    const hop = Math.max(0, Math.sin(f * 2.4 + variant)) * 7,
      scale = n * (1.07 + 0.095 * Math.sin(f * 0.7 + variant));
    c.translate(0, -hop);
    c.rotate(0.045 * Math.sin(f + variant));
    c.scale(scale, scale);
    c.fillStyle = "rgba(5,2,8,.58)";
    c.beginPath();
    c.ellipse(0, 31 + hop / scale, 24 + hop, 5, 0, 0, Math.PI * 2);
    c.fill();
    c.imageSmoothingEnabled = false;
    const sprite =
      rabbitSprites[variant % rabbitSprites.length]![
        Math.floor(f * 2 + variant) % 2
      ]!;
    if (clean) c.globalAlpha = 0.48;
    c.drawImage(sprite, -28, -35, 56, 68);
    if (clean) {
      c.globalAlpha = 0.7;
      rect(-29, -34, 58, 3, "#83f0cf");
      rect(-29, 30, 58, 3, "#83f0cf");
    }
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
      const sweepX = ((age * 150) % 1550) - 100;
      // Growth originates around administration, then fans out over the bank grid.
      for (let i = count - 1; i >= 0; i--) {
        const j = (i * 47) % 132,
          radius = Math.sqrt(j / 131),
          angle = j * 2.39996,
          x = 640 + Math.cos(angle) * 615 * radius,
          y = 360 + Math.sin(angle) * 267 * radius,
          size =
            i === 0
              ? e === "rabbit"
                ? 3.7
                : 1.6
              : (e === "rabbit" ? 1.45 : 1.25) *
                (0.88 + ((i * 17) % 9) * 0.039);
        const restored = e === "flu" && x < sweepX;
        bunny(x, y, i * 0.71 + t * 3.4, size, i % 4, restored);
      }
      if (e === "flu") {
        const x = sweepX;
        const g = c.createLinearGradient(x - 365, 0, x, 0);
        g.addColorStop(0, "#26d59000");
        g.addColorStop(1, "#38e4c2a8");
        c.fillStyle = g;
        c.fillRect(x - 365, 78, 365, 562);
        rect(x, 80, 4, 550, "#ccffdf");
        for (let i = 0; i < 22; i++) {
          const sy = 105 + ((i * 83 + age * 97) % 510);
          rect(
            x - 18 - ((i * 13) % 76),
            sy,
            12,
            3,
            i % 2 ? "#dcfff0" : "#70ffc8",
          );
        }
        glyph(e, t, x, 338, 300);
        rect(22, 92, 226, 58, "#061a16cc");
        text("FLU SHOT / REPAIR", 34, 118, 17, "#aaffd0");
        text(
          "BANKS RESTORED  " + Math.floor((x + 100) / 100),
          34,
          139,
          13,
          mint,
        );
      } else {
        // Keep the attack readable by separating the tiled banks from its red frontier.
        rect(0, 72, W, 575, "#24080b14");
        const glow = c.createRadialGradient(640, 355, 30, 640, 355, 590);
        glow.addColorStop(0, "#ff2c2422");
        glow.addColorStop(1, "#ff1e1400");
        c.fillStyle = glow;
        c.fillRect(0, 72, W, 575);
        rect(19, 80, 472, 40, "#190915e6");
        text(
          "REPLICATION FRONTIER  /  " + count + " INSTANCES",
          27,
          109,
          18,
          "#ffb69a",
        );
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
        if (i % (e === "incoming" ? 1 : 4) === 0)
          text("L" + String(100 + i).padStart(2, "0"), x - 20, y, 14);
      }
      if (n > 10) {
        c.strokeStyle = "#a8f5f0a0";
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(
          640,
          353,
          140 + Math.sin(t * 2) * 7,
          75 + Math.sin(t * 2) * 5,
          0,
          0,
          Math.PI * 2,
        );
        c.ellipse(640, 353, 211, 111, 0, 0, Math.PI * 2);
        c.stroke();
        for (let k = 0; k < 12; k++) {
          const a = t * 0.55 + (k * Math.PI) / 6,
            nx = 640 + Math.cos(a) * 224,
            ny = 353 + Math.sin(a) * 118;
          c.fillStyle = k % 3 ? "#71eaf0" : "#ff936d";
          c.fillRect(nx - 4, ny - 4, 8, 8);
        }
      }
      rect(469, 263, 342, 180, "#071021ee");
      c.strokeStyle = n > 10 ? "#ff8a6b" : "#78dce2";
      c.lineWidth = 2;
      c.strokeRect(469, 263, 342, 180);
      text(
        n > 10
          ? e === "gpi"
            ? "GPI / RELAY CRAWL"
            : "FSI / SCATTER WAVE"
          : "INCOMING CARRIERS",
        491,
        327,
        25,
        mint,
      );
      text(s.sessions + " ACTIVE SESSIONS", 491, 368, 21, gold);
      text(
        "PERIMETER / " + (n > 10 ? "BREACHED" : "MONITORING"),
        491,
        407,
        16,
        n > 10 ? red : mint,
      );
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
    } else if (e === "cookie") {
      // The local system console becomes a framed CRT interruption window.
      rect(302, 83, 676, 530, "#020b12ee");
      c.strokeStyle = "#48d6ed";
      c.lineWidth = 3;
      c.strokeRect(302, 83, 676, 530);
      c.strokeStyle = "#b7f5ff70";
      c.lineWidth = 1;
      c.strokeRect(309, 90, 662, 516);
      rect(310, 91, 660, 46, "#0c2634");
      text(
        "TERMINAL INTERRUPTION   /   COOKIE SERVICE",
        331,
        122,
        22,
        "#85e9f5",
      );
      const pulse = 0.96 + 0.04 * Math.sin(t * 3.5);
      c.save();
      c.translate(640, 348);
      c.scale(pulse, pulse);
      c.translate(-640, -348);
      c.shadowColor = "#27d9ff";
      c.shadowBlur = 6;
      glyph(e, t, 640, 348, 450);
      c.restore();
      text("TYPE COOKIE TO FEED", 414, 551, 30, "#ffd18a");
      text(
        "MEMORY PRESSURE  " + Math.round(100 - s.memory) + "%",
        419,
        583,
        18,
        "#9beaf1",
      );
      for (let i = 0; i < 8; i++) {
        const bx = 418 + i * 52;
        rect(
          bx,
          594,
          42,
          4,
          i < Math.round((100 - s.memory) / 12.5) ? "#f3a95e" : "#23505b",
        );
      }
    } else if (e === "kernel") {
      rect(0, 73, W, 570, "#08050ad0");
      for (let ring = 0; ring < 6; ring++) {
        c.strokeStyle =
          ["#ff714f", "#ffbf73", "#df5648", "#f7d18e"][ring % 4] + "cc";
        c.lineWidth = 3 + (ring % 2);
        c.beginPath();
        c.ellipse(
          640,
          350,
          90 + ring * 64,
          40 + ring * 35,
          t * 0.08 * (ring % 2 ? 1 : -1),
          0,
          Math.PI * 2,
        );
        c.stroke();
      }
      for (let j = 0; j < 34; j++) {
        const a = j * 2.399 + t * 0.16,
          r = 70 + (j % 9) * 46,
          xx = 640 + Math.cos(a) * r,
          yy = 350 + Math.sin(a) * r * 0.48;
        rect(xx - 3, yy - 3, 6, 6, j % 3 ? "#ff805c" : "#ffe5aa");
      }
      const core = c.createRadialGradient(640, 350, 6, 640, 350, 123);
      core.addColorStop(0, "#fff4d8");
      core.addColorStop(0.16, "#ffb15f");
      core.addColorStop(0.55, "#b73637");
      core.addColorStop(1, "#210d1b00");
      c.fillStyle = core;
      c.beginPath();
      c.arc(640, 350, 123, 0, Math.PI * 2);
      c.fill();
      rect(350, 522, 580, 70, "#08070be8");
      text("SYSTEM COMMAND PROCESSOR", 377, 551, 21, "#ffcb88");
      text(
        "TIMING COHERENCE  " + Math.max(0, 100 - Math.round(age * 4)) + "%",
        377,
        578,
        17,
        "#ff806a",
      );
    } else {
      rect(372, 98, 536, 505, "#010912ed");
      c.strokeStyle = "#ff9c70";
      c.lineWidth = 2;
      c.strokeRect(372, 98, 536, 505);
      c.shadowColor = red;
      c.shadowBlur = 18;
      glyph(e, t, 640, 325, 538);
      c.shadowBlur = 0;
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
      // Every cinematic effect uses the supplied simulation clock. Pause,
      // chapter jumps and playback speed therefore stay deterministic.
      const f = o.reduced ? 0 : o.steady ? t * 0.38 : t;
      const key = [
        s.mode,
        e,
        focus,
        Math.floor(f * 10),
        Math.floor(age * (o.reduced ? 1 : 10)),
        s.decisions,
        s.phase,
        Math.round(s.memory),
        Math.round(s.cpu),
        Math.round(s.health),
        s.sessions,
        s.tanker,
        s.history.length,
        s.sections
          .map((x) => `${x.effect}:${Math.round(x.level)}:${x.offline ? 1 : 0}`)
          .join("|"),
        Math.round(s.evidence),
        s.relay ? 1 : 0,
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
