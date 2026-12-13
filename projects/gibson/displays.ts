import * as THREE from "three";
import { bankNames, type State, type Options, type Effect } from "./model.ts";
import { entries } from "./simulation.ts";

// Canvas panels are authored at 512 × 1024 for the physical columns and at
// 1280 × 720 for the operators' system map. They update only when their
// incident state changes, keeping texture uploads bounded on integrated GPUs.
const W = 512,
  H = 1024,
  SW = 1280,
  SH = 720;
type Panel = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  key: string;
};
const names = [
  "AUTH",
  "ADMIN",
  "ACCT",
  "DBASE",
  "USERS",
  "OVERLAY",
  "MEMORY",
  "SCHED",
  "COMMS",
  "REMOTE",
  "FILES",
  "GARBAGE",
  "COMMAND",
  "KERNEL",
  "BALLAST",
];
const fileRows = [
  [
    "AUTHENTICATE",
    "GUEST",
    "SUPERVISOR",
    "OPERATOR",
    "ROOT.KEY",
    "SESSION.TABLE",
    "ACCESS.LOG",
    "TOKEN.CACHE",
    "TTY.04",
    "LOGIN.HISTORY",
  ],
  [
    "ADMIN",
    "SPOOL",
    "TASKS",
    "PROCESS.LIST",
    "MEMORY.MAP",
    "RESTART",
    "POLICY",
    "SERVICE",
    "DAEMON",
    "OWNER",
  ],
  [
    "LEDGER",
    "COST.CENTER",
    "INVOICE",
    "MINERAL.OPS",
    "CREDITS",
    "AUDIT",
    "GL.1995",
    "POSTING",
    "SUMMARY",
    "ARCHIVE",
  ],
  [
    "INDEX",
    "CATALOG",
    "SEISMIC",
    "ORE.SURVEY",
    "BASIN.4",
    "CORE.SAMPLES",
    "RESULTS",
    "SCHEMATIC",
    "RECORDS",
    "BACKUP",
  ],
  [
    "/HOME",
    "/USR",
    "D.WARD",
    "J.HALE",
    "T.MORROW",
    "STAFF",
    "NIGHTSHIFT",
    "PROFILES",
    "MAIL",
    "DESKTOP",
  ],
  [
    "OVERLAY.01",
    "SYSTEM.MAP",
    "DISPLAY",
    "LOGON",
    "KERNEL.IF",
    "VECTOR",
    "TABLE.3",
    "PATCH",
    "SYMBOLS",
    "DRAW",
  ],
  [
    "BANK.0",
    "ALLOCATED",
    "FREE.PAGES",
    "SWAP",
    "BUFFER.POOL",
    "QUEUE",
    "CACHE",
    "HEAP",
    "SEGMENT.2",
    "RESERVE",
  ],
  [
    "READY.QUEUE",
    "PID",
    "PRIORITY",
    "SLEEP",
    "RUNNING",
    "WAIT",
    "CLOCK",
    "DISPATCH",
    "LATENCY",
    "TIMESLICE",
  ],
  [
    "TTY",
    "MODEM.12",
    "MODEM.18",
    "PBX",
    "TRUNK.3",
    "PACKET.LOG",
    "ROUTE",
    "LINK.STATUS",
    "MUX",
    "DIAL.OUT",
  ],
  [
    "NODE.LONDON",
    "NODE.OSAKA",
    "NODE.BERLIN",
    "NODE.TORONTO",
    "NODE.SYDNEY",
    "REMOTE.TTY",
    "LINE.STATE",
    "HANDSHAKE",
    "CARRIER",
    "ROUTE.TABLE",
  ],
  [
    "VOLUME.00",
    "INDEX",
    "JOURNAL",
    "BLOCK.MAP",
    "BACKUP.B",
    "ARCHIVE",
    "TEMP",
    "SECTOR.18",
    "FRAGMENT",
    "RESTORE",
  ],
  [
    ".GARBAGE",
    "TRASH.02",
    "SPOOL.OLD",
    "TEMP.9",
    "/ROOT/.WORKSPACE/.GARBAGE",
    "WORM.COPY",
    "INDEX.BAK",
    "RECOVER",
    "UNALLOCATED",
    "PURGE.QUEUE",
  ],
  [
    "COMMAND.SHELL",
    "ECHO",
    "SYSTEM.MAP",
    "SYSSTAT",
    "TRACE",
    "HALT",
    "RESTART",
    "CONTROL",
    "CONSOLE",
    "OPERATOR",
  ],
  [
    "INSTRUCTION",
    "DISPATCH",
    "INTERRUPT",
    "VECTOR",
    "SCHEDULER",
    "CORE.0",
    "CORE.1",
    "MICROCODE",
    "PARITY",
    "CHECKSUM",
  ],
  [
    "BALLAST.SIM",
    "VESSEL.07",
    "PORT.TANK",
    "TRIM",
    "LOAD.STATE",
    "PUMP.3",
    "VALVE",
    "SATELLITE",
    "NAV.DATA",
    "MANUAL.MODE",
  ],
];
const palette = {
  cyan: "#9ce9ed",
  blue: "#57aebc",
  ink: "#07131b",
  faint: "#49656a",
  amber: "#ffbb70",
  red: "#ff654f",
  purple: "#b893ff",
  green: "#a6e2a2",
};
const effectColor = (e: Effect) =>
  e === "normal"
    ? "#63bac2"
    : [
          "cookie",
          "rabbit",
          "zero",
          "gpi",
          "fsi",
          "corrupt",
          "kernel",
          "saturation",
          "shutdown",
        ].includes(e)
      ? palette.red
      : e === "flu" || e === "antivirus" || e === "recover"
        ? "#8fe7b9"
        : palette.amber;
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { alpha: false });
  if (!x) throw Error("Canvas unavailable");
  return { canvas: c, ctx: x };
}
function frame(
  x: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
) {
  x.fillStyle = "#06121a";
  x.fillRect(0, 0, w, h);
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#123d4a");
  g.addColorStop(0.48, "#0b2835");
  g.addColorStop(1, "#071a25");
  x.fillStyle = g;
  x.fillRect(12, 12, w - 24, h - 24);
  x.strokeStyle = "#4c939c";
  x.lineWidth = 2;
  x.strokeRect(14, 14, w - 28, h - 28);
  x.strokeStyle = accent;
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(22, 35);
  x.lineTo(w - 22, 35);
  x.stroke();
}
function seedText(x: CanvasRenderingContext2D, ix: number) {
  const arr = fileRows[ix] ?? fileRows[0];
  return arr;
}
function pixelSprite(
  x: CanvasRenderingContext2D,
  rows: string[],
  colors: Record<string, string>,
  left: number,
  top: number,
  cell: number,
) {
  x.save();
  x.shadowBlur = 0;
  rows.forEach((row, y) => {
    for (let col = 0; col < row.length; col++) {
      const color = colors[row[col] ?? "."];
      if (color) {
        x.fillStyle = color;
        x.fillRect(left + col * cell, top + y * cell, cell + 0.14, cell + 0.14);
      }
    }
  });
  x.restore();
}
function drawIcon(
  x: CanvasRenderingContext2D,
  e: Effect,
  t: number,
  w: number,
  h: number,
) {
  const cx = w * 0.5,
    cy = h * 0.51,
    pulse = 0.8 + 0.2 * Math.sin(t * 4);
  if (e === "cookie") {
    // A newly drawn clockwork cookie-eater in chunky, phosphor-pixel art.
    const mouth = Math.floor(t * 3) % 2;
    const robot = [
      "........ddYYdd........",
      ".....dddCCCCCCddd.....",
      "...ddCbbbbbbCCCCBdd...",
      "..dCbCCCCCCCCCCCBBBd..",
      ".dCbBddddddddddddBBBd.",
      ".dCBdkWWWWkkWWWWkdBBd.",
      "dBCBdkWWkkWWWWkkWdBBBd",
      "dBCBdkWWkkWWWWkkWdBBBd",
      "dBCBdkWWWWkkWWWWkdBBBd",
      "dBCBBddddddddddddBBBRd",
      ".dBCBBBBCCCCCCBBBBBRd.",
      "..dBBddddddddddddBRd..",
      "..dBdWWWkkkkkkWWWdRd..",
      "..dBdkkkkkkkkkkkkdRd..",
      "..dBdkkYYkkkkYYkkdRd..",
      "...dBddddddddddddRd...",
      "....dBBBBBBBBBBBRd....",
      ".....ddRRRRRRRRdd.....",
      ".....dYYd....dYYd.....",
    ];
    if (!mouth) {
      robot[12] = "..dBdWWWWWWWWWWWWdRd..";
      robot[13] = "..dBBddddddddddddRRd..";
      robot[14] = "..dBBBBBBBBBBBBBRRRd..";
      robot[15] = "...dBBBBBBBBBBBBRRd...";
    }
    const colors = {
      d: "#03121d",
      B: "#0963b8",
      C: "#19bbed",
      W: "#fdfcdf",
      b: "#adf5ff",
      k: "#100a22",
      Y: "#ffaf3f",
      R: "#17367b",
    };
    x.save();
    const hop = Math.sin(t * 3.2) * 3;
    pixelSprite(x, robot, colors, cx - 88, cy - 79 + hop, 8);
    // Rotating status beacon, jaw lights and a cookie hopping toward the mouth.
    x.fillStyle = "#f5b86a";
    x.fillRect(cx - 14, cy - 91 + hop, 28, 7);
    x.fillStyle = "#54e8f2";
    x.fillRect(cx - 4, cy - 101 + hop, 8, 10);
    const cookieX = cx + 75 - 72 * Math.pow((t * 1.5) % 1, 2);
    const cookieY = cy + 7 - 9 * Math.sin(t * 1.5 * Math.PI);
    x.fillStyle = "#d69a50";
    x.fillRect(cookieX, cookieY, 31, 31);
    x.fillStyle = "#f1c47d";
    x.fillRect(cookieX + 5, cookieY - 5, 21, 7);
    x.fillStyle = "#402c20";
    for (const [dx, dy] of [
      [7, 8],
      [20, 13],
      [12, 23],
      [25, 4],
    ])
      x.fillRect(cookieX + dx, cookieY + dy, 5, 5);
    x.restore();
    x.fillStyle = "#ffe0a5";
    x.font = "bold 17px monospace";
    x.textAlign = "center";
    x.fillText(mouth ? "CHOMP / PLEASE" : "COOKIE / PLEASE", cx, cy + 92);
  } else if (e === "rabbit") {
    const n = Math.min(9, 1 + Math.floor(t * 1.7));
    const rabbitRows = [
      "......ddd....ddd......",
      ".....deeed..deeed.....",
      "....depppeddeppped....",
      "....deeee....eeee....",
      "......deeeeeee........",
      ".....deewwwweeed.......",
      "....deewwkewweeed......",
      "....deewwwweeeed.......",
      ".....deeeeeeeed........",
      "......deeeeed...........",
      "......deeeekeed..........",
      ".....deeeeeeekeed........",
      "....deeeeeeeeeeed.......",
      "....deeeeeeeeeeed.......",
      ".....deee..deee..........",
      "....dd......dd...........",
    ];
    const rabbitColors = {
      d: "#1a1920",
      e: "#d8e2e4",
      w: "#fff7df",
      k: "#39434c",
      p: "#e7a9b0",
    };
    for (let i = 0; i < n; i++) {
      const xx = cx + Math.cos(i * 2.4 + t * 0.55) * ((i % 3) * 17 + 5),
        yy = cy + Math.sin(i * 1.7 + t * 0.6) * ((i % 2) * 15 + 4);
      x.save();
      x.translate(xx, yy);
      x.rotate(Math.sin(t * 2 + i * 9) * 0.12);
      const s = 0.6 + ((i * 7) % 5) * 0.13;
      x.scale(s, s);
      x.fillStyle = "rgba(12,4,9,.55)";
      x.fillRect(-24, 25, 48, 5);
      x.imageSmoothingEnabled = false;
      pixelSprite(x, rabbitRows, rabbitColors, -42, -42, 4);
      // A quick ear twitch and hop keep each replica alive as it spreads.
      x.fillStyle = i % 3 === 0 ? "#ffd1a3" : "#ff9b83";
      if (Math.sin(t * 4 + i * 3) > 0.45) x.fillRect(-6, -39, 4, 5);
      x.restore();
    }
  } else if (e === "flu") {
    x.save();
    x.translate(cx, cy);
    const sweep = Math.sin(t * 1.2) * 15;
    x.strokeStyle = "#a4eac0";
    x.lineWidth = 3;
    x.beginPath();
    x.arc(0, 0, 59, -1.4, 1.4);
    x.stroke();
    x.fillStyle = "#69e0ab";
    x.beginPath();
    x.arc(sweep, 0, 34, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = "#dbffe7";
    x.lineWidth = 3;
    x.beginPath();
    x.arc(sweep, 0, 24, -1.1, 1.1);
    x.stroke();
    // Long glass syringe with an advancing treatment dose.
    x.save();
    x.rotate(-0.7);
    x.fillStyle = "#c9fff0";
    x.fillRect(30, -9, 65, 18);
    x.fillStyle = "#62e2bb";
    x.fillRect(34, -5, 20 + ((t * 12) % 31), 10);
    x.strokeStyle = "#f4ffe7";
    x.lineWidth = 3;
    x.strokeRect(30, -9, 65, 18);
    x.beginPath();
    x.moveTo(95, 0);
    x.lineTo(118, 0);
    x.moveTo(23, -15);
    x.lineTo(23, 15);
    x.stroke();
    for (let mark = 0; mark < 4; mark++) {
      x.beginPath();
      x.moveTo(52 + mark * 9, -5);
      x.lineTo(52 + mark * 9, 0);
      x.stroke();
    }
    x.restore();
    x.fillStyle = "#ffe3a5";
    x.fillRect(-7, -7, 14, 14);
    x.fillStyle = "#1b4133";
    x.fillRect(-2, -5, 4, 10);
    x.fillRect(-5, -2, 10, 4);
    x.restore();
  } else if (e === "zero") {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = "#ff705d";
    x.fillStyle = "#ff705d";
    x.lineWidth = 5;
    x.beginPath();
    x.arc(0, -15, 24, Math.PI, Math.PI * 2);
    x.stroke();
    x.fillRect(-28, -15, 56, 43);
    x.fillStyle = "#111720";
    x.beginPath();
    x.arc(0, 2, 5, 0, 7);
    x.fill();
    x.fillRect(-2, 3, 4, 12);
    x.strokeStyle = "#f3c184";
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(-74, 52);
    x.lineTo(74, 52);
    x.moveTo(-52, 67);
    x.lineTo(52, 67);
    x.stroke();
    x.fillStyle = "#ff9a70";
    x.font = "bold 19px monospace";
    x.textAlign = "center";
    x.fillText("LOGIN / OVERLAY", 0, 94);
    x.restore();
  } else if (e === "gpi" || e === "fsi") {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = e === "gpi" ? "#ff634e" : "#cf83ff";
    x.fillStyle = x.strokeStyle;
    x.lineWidth = 4;
    if (e === "gpi") {
      for (let lane = 0; lane < 3; lane++) {
        const yy = -35 + lane * 34,
          step = (t * 110 + lane * 59) % 170;
        x.beginPath();
        x.moveTo(-105, yy);
        x.lineTo(105, yy);
        x.stroke();
        for (let j = 0; j < 3; j++) {
          const xx = ((step + j * 74 + 105) % 210) - 105;
          x.beginPath();
          x.moveTo(xx, yy - 7);
          x.lineTo(xx + 8, yy);
          x.lineTo(xx, yy + 7);
          x.closePath();
          x.fill();
        }
      }
    } else {
      for (let spoke = 0; spoke < 12; spoke++) {
        const a = (spoke * Math.PI) / 6 + t * 0.4,
          r = 28 + (spoke % 3) * 19;
        x.save();
        x.rotate(a);
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(r, 0);
        x.stroke();
        x.fillRect(r - 3, -8, 7, 16);
        x.restore();
      }
      x.beginPath();
      x.arc(0, 0, 17, 0, 7);
      x.stroke();
    }
    x.font = "bold 18px monospace";
    x.textAlign = "center";
    x.fillText(e === "gpi" ? "GPI / RELAY CRAWL" : "FSI / SCATTER WAVE", 0, 83);
    x.restore();
  } else if (e === "kernel") {
    x.save();
    x.translate(cx, cy);
    for (let r = 0; r < 4; r++) {
      x.strokeStyle = ["#ff6b59", "#ffc16c", "#d77a56", "#ffe0a0"][r]!;
      x.lineWidth = 4;
      x.beginPath();
      x.ellipse(
        0,
        0,
        23 + r * 15,
        12 + r * 9,
        t * 0.12 + r * 0.8,
        0,
        Math.PI * 2,
      );
      x.stroke();
    }
    x.fillStyle = "#fff0c1";
    x.beginPath();
    x.arc(0, 0, 9, 0, 7);
    x.fill();
    x.textAlign = "center";
    x.fillStyle = "#ff9572";
    x.font = "bold 18px monospace";
    x.fillText("CORE / PARITY", 0, 83);
    x.restore();
  } else if (e === "shutdown" || e === "corrupt") {
    x.save();
    x.strokeStyle = e === "shutdown" ? "#ff9b6a" : "#ff705d";
    x.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const yy = cy - 43 + i * 21,
        cut = Math.sin(t * 5 + i * 2) * 24;
      x.beginPath();
      x.moveTo(cx - 91, yy);
      x.lineTo(cx + cut - 12, yy);
      x.moveTo(cx + cut + 16, yy);
      x.lineTo(cx + 91, yy);
      x.stroke();
      if (e === "shutdown" && i < Math.floor(t * 2) % 6)
        x.clearRect(cx - 91, yy - 3, 182, 8);
    }
    x.fillStyle = "#ff9b72";
    x.font = "bold 19px monospace";
    x.textAlign = "center";
    x.fillText(
      e === "shutdown" ? "SEQUENTIAL HALT" : "DATA / CHECKSUM",
      cx,
      cy + 75,
    );
    x.restore();
  } else if (e === "antivirus") {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = "#9dffd0";
    x.fillStyle = "#173b32";
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(0, -48);
    x.lineTo(42, -31);
    x.lineTo(37, 13);
    x.quadraticCurveTo(28, 42, 0, 56);
    x.quadraticCurveTo(-28, 42, -37, 13);
    x.lineTo(-42, -31);
    x.closePath();
    x.fill();
    x.stroke();
    x.strokeStyle = "#d8ffdc";
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(-19, 1);
    x.lineTo(-5, 16);
    x.lineTo(23, -19);
    x.stroke();
    x.fillStyle = "#b9ffd7";
    x.textAlign = "center";
    x.font = "bold 17px monospace";
    x.fillText("SCAN / REPAIR", 0, 84);
    x.restore();
  } else if (e === "isolate") {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = "#ffb96b";
    x.fillStyle = "rgba(255,185,107,.12)";
    x.lineWidth = 4;
    x.setLineDash([12, 7]);
    const phase = t * 18;
    x.beginPath();
    x.roundRect(-79, -42, 158, 84, 12);
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = "#ffb96b";
    for (let j = 0; j < 4; j++) {
      const a = phase + (j * Math.PI) / 2,
        xx = Math.cos(a) * 72,
        yy = Math.sin(a) * 37;
      x.beginPath();
      x.arc(xx, yy, 5, 0, 7);
      x.fill();
    }
    x.fillStyle = "#ffe2b2";
    x.textAlign = "center";
    x.font = "bold 17px monospace";
    x.fillText("SECTION SEALED", 0, 79);
    x.restore();
  } else if (e === "recover") {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = "#98e9b2";
    x.lineWidth = 4;
    x.beginPath();
    for (let j = 0; j < 13; j++) {
      const xx = -96 + j * 16,
        amp = 18 + Math.sin(t * 2 + j * 0.7) * 12,
        yy = Math.sin(j * 0.9 - t * 2) * amp;
      if (j === 0) x.moveTo(xx, yy);
      else x.lineTo(xx, yy);
    }
    x.stroke();
    x.fillStyle = "#b8ffd0";
    x.textAlign = "center";
    x.font = "bold 18px monospace";
    x.fillText("BASELINE RESTORED", 0, 68);
    x.restore();
  } else if (e === "saturation") {
    x.save();
    x.translate(cx, cy);
    x.fillStyle = "#ff795c";
    x.strokeStyle = "#ffbd79";
    x.lineWidth = 3;
    for (let j = 0; j < 8; j++) {
      const h = 18 + ((j * 19 + Math.floor(t * 10)) % 67);
      x.fillRect(-91 + j * 26, 36 - h, 18, h);
    }
    x.beginPath();
    x.moveTo(-104, -43);
    x.lineTo(104, -43);
    x.stroke();
    x.fillStyle = "#ffd3a0";
    x.textAlign = "center";
    x.font = "bold 18px monospace";
    x.fillText("FREE PAGES / LOW", 0, 68);
    x.restore();
  } else if (e === "congestion") {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = "#f3bd70";
    x.lineWidth = 4;
    for (let j = 0; j < 5; j++) {
      const yy = -42 + j * 22;
      x.beginPath();
      x.moveTo(-101, yy);
      for (let k = 0; k < 7; k++)
        x.lineTo(-75 + k * 25, yy + Math.sin(t * 7 + j + k) * 8);
      x.stroke();
    }
    x.fillStyle = "#ffe1aa";
    x.textAlign = "center";
    x.font = "bold 18px monospace";
    x.fillText("QUEUE BACKLOG", 0, 80);
    x.restore();
  } else if (e === "pirate") {
    x.save();
    x.translate(cx, cy);
    x.fillStyle = "#ffe7c2";
    x.beginPath();
    x.arc(0, 0, 43, 0, 7);
    x.fill();
    x.fillStyle = "#17212a";
    x.fillRect(-33, -14, 25, 16);
    x.beginPath();
    x.moveTo(-34, -20);
    x.lineTo(-2, -26);
    x.lineTo(-9, 0);
    x.lineTo(-34, 0);
    x.closePath();
    x.fill();
    x.fillStyle = "#17212a";
    x.beginPath();
    x.arc(19, -10, 4, 0, 7);
    x.fill();
    x.strokeStyle = "#a66e45";
    x.lineWidth = 4;
    x.beginPath();
    x.arc(9, 11, 18, 0.25, Math.PI - 0.2);
    x.stroke();
    x.fillStyle = "#ffe7c2";
    x.font = "bold 18px monospace";
    x.textAlign = "center";
    x.fillText("UNEXPECTED DOODLE", 0, 74);
    x.restore();
  } else if (e === "trace") {
    x.save();
    x.translate(cx, cy);
    x.strokeStyle = "#8be1e5";
    x.lineWidth = 3;
    x.beginPath();
    x.arc(0, 0, 47, 0, 7);
    x.arc(0, 0, 27, 0, 7);
    x.moveTo(-58, 0);
    x.lineTo(58, 0);
    x.moveTo(0, -58);
    x.lineTo(0, 58);
    x.stroke();
    x.save();
    x.rotate(t * 1.8);
    x.fillStyle = "rgba(103,226,227,.24)";
    x.beginPath();
    x.moveTo(0, 0);
    x.arc(0, 0, 45, -0.42, 0.03);
    x.closePath();
    x.fill();
    x.fillStyle = "#ffcb85";
    x.beginPath();
    x.arc(31, -24, 5, 0, 7);
    x.fill();
    x.restore();
    x.fillStyle = "#b7e6e7";
    x.font = "bold 16px monospace";
    x.textAlign = "center";
    x.fillText("RELAY TRACE", 0, 78);
    x.restore();
  } else if (e === "incoming") {
    x.strokeStyle = "#84dce1";
    x.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const yy = cy - 50 + i * 19,
        dx = ((t * 70 + i * 83) % 120) - 60;
      x.beginPath();
      x.moveTo(cx - 100, yy);
      x.lineTo(cx + dx, yy);
      x.stroke();
      x.fillStyle = i % 2 ? "#ffbd70" : "#91e2e4";
      x.fillRect(cx + dx - 4, yy - 4, 8, 8);
    }
    x.fillStyle = "#b7e6e7";
    x.font = "16px monospace";
    x.textAlign = "center";
    x.fillText("REMOTE CARRIER", cx, cy + 72);
  }
}
function drawIconAt(
  x: CanvasRenderingContext2D,
  e: Effect,
  t: number,
  w: number,
  h: number,
  atX: number,
  atY: number,
  sx: number,
  sy: number,
) {
  x.save();
  x.translate(atX, atY);
  x.scale(sx, sy);
  x.translate(-w * 0.5, -h * 0.51);
  drawIcon(x, e, t, w, h);
  x.restore();
}
/** Draw an incident glyph around (128, 128) on a 256px canvas. */
export function drawGlyph(ctx: CanvasRenderingContext2D, e: Effect, t: number) {
  drawIcon(ctx, e, t, 256, 256);
}
/** Draw the same incident artwork inside a HUD/canvas card. Coordinates are pixels. */
export function drawAttackIllustration(
  ctx: CanvasRenderingContext2D,
  effect: Effect,
  time: number,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  const sx = width / 210,
    sy = height / 155;
  drawIconAt(ctx, effect, time, SW, SH, x + width / 2, y + height / 2, sx, sy);
  ctx.restore();
}
function panelDraw(p: Panel, i: number, s: State, t: number, focus: number) {
  const x = p.ctx;
  frame(x, W, H, effectColor(s.sections[i]?.effect ?? "normal"));
  x.textAlign = "left";
  x.font = "bold 17px monospace";
  x.fillStyle = "#dfc49b";
  x.fillText("ELLINGSON / SYS 04", 34, 62);
  x.textAlign = "right";
  x.fillStyle = "#75b9bd";
  x.fillText(String(i + 1).padStart(2, "0") + "  " + names[i], W - 34, 62);
  x.textAlign = "left";
  x.fillStyle = "#efffff";
  x.shadowColor = "#54cfe0";
  x.shadowBlur = 9;
  x.font = "bold 30px monospace";
  x.fillText(bankNames[i]?.toUpperCase() ?? "SYSTEM", 34, 108);
  x.shadowBlur = 0;
  x.fillStyle = "#bae9ea";
  x.font = "15px monospace";
  x.fillText(
    "DIRECTORY SERVICE  /  VOLUME " + String(i + 1).padStart(2, "0"),
    34,
    139,
  );
  const eff = s.sections[i]?.effect ?? "normal",
    level = s.sections[i]?.level ?? 0;
  const rows = seedText(x, i),
    top = 208,
    rowHeight = 34,
    colWidth = 213;
  x.font = "bold 21px monospace";
  const live = entries.filter((entry) => entry.bankId === i);
  const candidates = [
    ...live.map((e) => e.path.split("/").filter(Boolean).pop() ?? e.path),
    ...rows,
  ];
  for (let n = 0; n < 30; n++) {
    const row = candidates[n % candidates.length] ?? rows[n % rows.length];
    const col = Math.floor(n / 15),
      line = n % 15,
      xx = 34 + col * colWidth,
      yy = top + line * rowHeight;
    if (line === (Math.floor(t * 1.7) + i) % 15) {
      x.fillStyle = "#26798c";
      x.fillRect(xx - 8, yy - 23, colWidth - 8, 29);
      x.fillStyle = "#ffffff";
    } else x.fillStyle = line % 4 === 0 ? "#ffffff" : "#daf7f4";
    x.fillText(line % 5 === 0 ? "▸ " + row : "  " + row, xx, yy, colWidth - 80);
    x.textAlign = "right";
    x.fillStyle = "#c2eded";
    x.fillText(
      line % 3 === 0 ? "DIR" : `${(n * 73 + i * 19) % 999}K`,
      xx + colWidth - 14,
      yy,
    );
    x.textAlign = "left";
  }
  x.strokeStyle = "rgba(177,246,246,.5)";
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(255, 175);
  x.lineTo(255, 735);
  x.stroke();
  x.strokeStyle = "#35515a";
  x.beginPath();
  x.moveTo(28, 770);
  x.lineTo(W - 28, 770);
  x.stroke();
  // A unique, illustrated miniature incident state becomes visible on the actual directory face.
  if (eff !== "normal") {
    x.save();
    x.beginPath();
    x.rect(63, 791, 386, 166);
    x.clip();
    x.fillStyle = "rgba(2,8,12,.88)";
    x.fillRect(63, 791, 386, 166);
    x.strokeStyle = effectColor(eff);
    x.lineWidth = 3;
    x.strokeRect(64, 792, 384, 164);
    drawIconAt(x, eff, t, W, H, W * 0.5, 866, 1.7, 1.08);
    x.textAlign = "left";
    x.fillStyle = effectColor(eff);
    x.shadowColor = effectColor(eff);
    x.shadowBlur = 11;
    x.font = "bold 18px monospace";
    x.fillText(`${eff.toUpperCase()}  /  ${Math.round(level)}%`, 79, 944);
    x.restore();
  } else if (i === focus) {
    x.fillStyle = "#86ced0";
    x.font = "14px monospace";
    x.fillText("INSPECTED / SELECT TO OPEN", 34, 816);
  }
  if (eff === "normal") {
    const meterX = 34,
      meterY = 857,
      meterW = 444;
    x.fillStyle = "#10262c";
    x.fillRect(meterX, meterY, meterW, 12);
    x.fillStyle = eff === "normal" ? "#72bcc2" : effectColor(eff);
    x.fillRect(meterX, meterY, meterW * Math.max(0.04, level / 100), 12);
    x.fillStyle = "#78979a";
    x.font = "13px monospace";
    x.fillText(
      `CAPACITY ${Math.max(0, 100 - level)}%     SERVICE ${s.sections[i]?.offline ? "OFFLINE" : "NOMINAL"}`,
      34,
      900,
    );
  }
  x.fillStyle = "#28434a";
  x.fillRect(34, 971, 444, 2);
  x.fillStyle = "#84b6b8";
  x.font = "12px monospace";
  x.fillText(
    "SYS 04   NODE " +
      String((i * 17 + 42) % 99).padStart(2, "0") +
      "   " +
      (s.sections[i]?.offline ? "FAULT" : "READY"),
    34,
    997,
  );
}
function shellDraw(p: Panel, s: State, t: number, focus: number) {
  const x = p.ctx;
  frame(x, SW, SH, "#e5a75d");
  x.textAlign = "left";
  x.fillStyle = "#f0c181";
  x.font = "bold 20px monospace";
  x.fillText("GIBSON   /   SYSTEM COMMAND SHELL", 32, 58);
  x.textAlign = "right";
  x.fillStyle = "#d3a36e";
  x.font = "15px monospace";
  x.fillText("ELLINGSON MINERAL  •  NODE 04", SW - 32, 58);
  x.strokeStyle = "#72533e";
  x.beginPath();
  x.moveTo(28, 78);
  x.lineTo(SW - 28, 78);
  x.stroke();
  x.fillStyle = "#d8b487";
  x.font = "15px monospace";
  x.textAlign = "left";
  x.fillText("PROCESSOR LOAD", 36, 113);
  x.fillText("MEMORY FREE", 36, 216);
  x.fillText("ACTIVE SESSIONS", 36, 319);
  const metrics = [
    [s.cpu, 144],
    [s.memory, 247],
    [Math.min(100, s.sessions * 2.2), 350],
  ] as const;
  for (const [v, y] of metrics) {
    x.fillStyle = "#33251c";
    x.fillRect(36, y, 430, 16);
    x.fillStyle = (y === 247 ? v < 25 : y === 144 && v > 76)
      ? "#e66e50"
      : "#c79155";
    x.fillRect(36, y, 430 * Math.max(0, Math.min(1, v / 100)), 16);
    x.fillStyle = "#f0cf9f";
    x.font = "bold 18px monospace";
    x.fillText(
      y === 350 ? String(s.sessions) : `${Math.round(v)}%`,
      480,
      y + 15,
    );
  }
  x.fillStyle = "#f4cf99";
  x.font = "14px monospace";
  x.fillText("SYSTEM SECTIONS / LIVE STATUS", 36, 409);
  const cols = 5,
    cw = 150,
    ch = 76,
    gap = 10,
    startX = 36,
    startY = 430;
  for (let i = 0; i < 15; i++) {
    const c = i % cols,
      r = Math.floor(i / cols),
      xx = startX + c * (cw + gap),
      yy = startY + r * (ch + gap),
      sec = s.sections[i],
      active = sec?.effect !== "normal",
      color = active ? effectColor(sec?.effect ?? "normal") : "#80b8a7";
    x.fillStyle = active ? "#3b211d" : "#172c27";
    x.fillRect(xx, yy, cw, ch);
    x.strokeStyle = i === focus ? "#fff0bd" : active ? color : "#53664e";
    x.lineWidth = i === focus ? 3 : 1;
    x.strokeRect(xx, yy, cw, ch);
    x.fillStyle = "#ddc092";
    x.font = "bold 12px monospace";
    x.fillText(names[i], xx + 8, yy + 19);
    x.fillStyle = color;
    x.font = "11px monospace";
    x.fillText(
      sec?.offline
        ? "ISOLATED"
        : active
          ? (sec?.effect.toUpperCase() ?? "ALERT")
          : "NOMINAL",
      xx + 8,
      yy + 39,
    );
    x.fillStyle = "#705c47";
    x.fillRect(xx + 8, yy + 51, cw - 16, 6);
    x.fillStyle = color;
    x.fillRect(
      xx + 8,
      yy + 51,
      (cw - 16) * Math.max(0.04, (sec?.level ?? 0) / 100),
      6,
    );
  }
  const x0 = 850,
    y0 = 118,
    w = 385,
    h = 435;
  x.fillStyle = "#100e0b";
  x.fillRect(x0, y0, w, h);
  x.strokeStyle = "#936844";
  x.strokeRect(x0, y0, w, h);
  x.fillStyle = "#e6bd81";
  x.font = "bold 16px monospace";
  x.fillText("EVENT / CONSOLE LOG", x0 + 16, y0 + 27);
  const hot = s.sections.reduce(
    (best, q, i) =>
      q.effect !== "normal" && (best < 0 || q.since > s.sections[best].since)
        ? i
        : best,
    -1,
  );
  const logs = s.history.slice(0, hot >= 0 ? 4 : 13).reverse();
  x.font = "12px monospace";
  for (let j = 0; j < logs.length; j++) {
    x.fillStyle = j === logs.length - 1 ? "#ffe1a7" : "#ac997c";
    x.fillText(
      logs[j].slice(0, 46),
      x0 + 14,
      hot >= 0 ? y0 + 337 + j * 22 : y0 + 58 + j * 27,
    );
  }
  if (s.history.length === 0) {
    [
      "SYS 04       ONLINE",
      "TTY 12       IDLE",
      "VOLUME 00   MOUNTED",
      "SECURITY    MONITORING",
    ].forEach((line, j) => {
      x.fillStyle = "#bda481";
      x.fillText(
        line,
        x0 + 14,
        hot >= 0 ? y0 + 337 + j * 22 : y0 + 63 + j * 27,
      );
    });
  }
  if (hot >= 0) {
    const q = s.sections[hot]!;
    x.save();
    x.beginPath();
    x.rect(x0 + 7, y0 + 91, 371, 230);
    x.clip();
    drawIconAt(x, q.effect, t, SW, SH, x0 + 192, y0 + 204, 2.15, 1.16);
    x.restore();
  }
  x.fillStyle = "#171714";
  x.fillRect(850, 580, 385, 74);
  x.strokeStyle = "#806447";
  x.strokeRect(850, 580, 385, 74);
  x.fillStyle = "#efbf7b";
  x.font = "bold 16px monospace";
  x.fillText(`TANKER 07   ${s.tanker.toUpperCase()}`, 867, 609);
  x.fillStyle = s.tanker === "safe" ? "#93d19c" : "#ff775d";
  x.fillRect(
    867,
    624,
    Math.max(
      4,
      (s.tanker === "safe" ? 1 : s.tanker === "danger" ? 0.58 : 0.12) * 350,
    ),
    8,
  );
  x.textAlign = "left";
  x.fillStyle = "#a58b6b";
  x.font = "12px monospace";
  x.fillText(
    "OPERATOR 04    /    ELLINGSON MINERAL    /    LOCAL CONSOLE",
    36,
    SH - 26,
  );
}
export function createDisplays() {
  const panels: THREE.CanvasTexture[] = [];
  const refs: Panel[] = [];
  for (let i = 0; i < bankNames.length; i++) {
    const c = canvas(W, H);
    const texture = new THREE.CanvasTexture(c.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    const p: Panel = { ...c, texture, key: "" };
    refs.push(p);
    panels.push(texture);
  }
  const sc = canvas(SW, SH),
    shell: Panel = {
      ...sc,
      texture: new THREE.CanvasTexture(sc.canvas),
      key: "",
    };
  shell.texture.colorSpace = THREE.SRGBColorSpace;
  shell.texture.anisotropy = 4;
  shell.texture.minFilter = THREE.LinearMipmapLinearFilter;
  let lastTime = -1,
    lastFocus = -1,
    lastSec = "";
  const lastPanelKeys = Array.from({ length: bankNames.length }, () => "");
  const pendingPanels = new Set<number>();
  for (let i = 0; i < refs.length; i++) {
    panelDraw(
      refs[i]!,
      i,
      {
        sections: bankNames.map(() => ({
          effect: "normal",
          level: 0,
          offline: false,
          since: 0,
        })),
        memory: 80,
        cpu: 12,
        sessions: 8,
        history: [],
      } as unknown as State,
      0,
      -1,
    );
    refs[i]!.texture.needsUpdate = true;
  }
  shellDraw(
    shell,
    {
      cpu: 12,
      memory: 80,
      sessions: 8,
      sections: bankNames.map(() => ({
        effect: "normal",
        level: 0,
        offline: false,
        since: 0,
      })),
      history: [],
      tanker: "safe",
    } as unknown as State,
    0,
    -1,
  );
  shell.texture.needsUpdate = true;
  return {
    panels,
    shell: shell.texture,
    update(s: State, t: number, opts: Options, focus: number) {
      // Animation follows the local clock to freeze on pause. State
      // snapshots are compared independently, so timeline seeks redraw at once.
      const visualT = opts.reduced ? 0 : t,
        incident = s.sections
          .map(
            (q) =>
              `${q.effect}:${Math.round(q.level / 5)}:${q.offline ? 1 : 0}`,
          )
          .join("|"),
        tick = Math.floor(visualT * 2);
      // In-motion cursor is low frequency and limited to the selected panel.
      if (
        incident !== lastSec ||
        tick !== lastTime ||
        focus !== lastFocus ||
        pendingPanels.size > 0
      ) {
        if (incident !== lastSec)
          for (let i = 0; i < refs.length; i++) {
            const sec = s.sections[i],
              key = sec
                ? sec.effect +
                  ":" +
                  Math.round(sec.level / 5) +
                  ":" +
                  (sec.offline ? 1 : 0)
                : "";
            if (lastPanelKeys[i] !== key) pendingPanels.add(i);
            lastPanelKeys[i] = key;
          }
        if (tick !== lastTime)
          for (let i = 0; i < refs.length; i++)
            if (s.sections[i]?.effect !== "normal" || i === tick % 15)
              pendingPanels.add(i);
        if (focus !== lastFocus) {
          if (focus >= 0 && focus < refs.length) pendingPanels.add(focus);
          if (lastFocus >= 0 && lastFocus < refs.length)
            pendingPanels.add(lastFocus);
        }
        // At most three routine uploads per frame. Incident changes bypass the queue to keep the banks synchronized.
        const queue = [...pendingPanels];
        for (const i of queue.slice(0, incident !== lastSec ? 15 : 3)) {
          const p = refs[i];
          if (p) {
            panelDraw(p, i, s, visualT, focus);
            p.texture.needsUpdate = true;
            pendingPanels.delete(i);
          }
        }
        shellDraw(shell, s, visualT, focus);
        shell.texture.needsUpdate = true;
        lastTime = tick;
        lastFocus = focus;
        lastSec = incident;
      }
    },
  };
}
