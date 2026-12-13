import {
  districts,
  routes,
  facilities,
  nearest,
  type Point,
} from "./scenario.ts";
import { episodes } from "./episodes.ts";
import { book } from "./progress.ts";
import type { Player } from "./movement.ts";
export function drawMap(
  canvas: HTMLCanvasElement,
  p: Player,
  incident: number,
  dest?: Point,
  large = false,
) {
  const ctx = canvas.getContext("2d")!,
    size = canvas.width;
  ctx.setTransform(size / 210, 0, 0, size / 210, 0, 0);
  ctx.clearRect(0, 0, 210, 210);
  const xy = (q: Point) => [105 + q.x, 105 - q.z] as const;
  const point = (q: Point, color: string, r: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(...xy(q), r, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.strokeStyle = "#5275a8";
  ctx.lineWidth = 6;
  for (const { a, b } of routes) {
    ctx.beginPath();
    ctx.moveTo(...xy(a));
    ctx.lineTo(...xy(b));
    ctx.stroke();
  }
  ctx.textAlign = "center";
  ctx.font = "bold 9px monospace";
  for (const [i, d] of districts.entries()) {
    const [x, y] = xy(d);
    ctx.fillStyle =
      incident === i
        ? "#92345d"
        : book.seen.includes(i)
          ? "#365d8e"
          : "#273655";
    ctx.strokeStyle = d.tint;
    ctx.lineWidth = 1.2;
    ctx.fillRect(x - 24, y - 24, 48, 48);
    ctx.strokeRect(x - 24, y - 24, 48, 48);
    ctx.fillStyle = "#fff";
    ctx.fillText((incident === i ? "! " : "") + d.code, x, y + 3);
    if (large) {
      ctx.font = "6px monospace";
      ctx.fillText(
        (episodes.some((e) => e.zone === i) ? "★ " : "") +
          (book.seen.includes(i) ? "LINK" : "LOCK"),
        x,
        y + 17,
      );
      ctx.font = "bold 9px monospace";
    }
  }
  if (large) for (const f of facilities) point(f, "#ffc36f", 2);
  if (dest) point(dest, "#ffe080", 4);
  const pos = p.room < 0 ? p : facilities[p.room];
  point(pos, "#072444", 6);
  ctx.save();
  ctx.translate(...xy(pos));
  ctx.rotate(p.yaw);
  ctx.fillStyle = "#74fff0";
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(-4, 4);
  ctx.lineTo(4, 4);
  ctx.fill();
  ctx.restore();
}
