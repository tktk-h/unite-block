import { GameState } from "../logic/game";
import { EMPTY, Grid } from "../logic/board";
import { tileColor } from "../config";

const FONT = '"Fredoka", "Hiragino Maru Gothic ProN", system-ui, sans-serif';

// アニメ中に盤面の代わりに描く情報
export interface AnimView {
  grid: Grid;
  scales: Map<string, number>;
  falling: { value: number; col: number; rowF: number } | null;
}

export interface Layout {
  cellSize: number;
  boardX: number;
  boardY: number;
  hudHeight: number;
  trayY: number;
  trayHeight: number;
  holdRect: { x: number; y: number; w: number; h: number };
}

export function computeLayout(
  state: GameState,
  width: number,
  height: number
): Layout {
  const hudHeight = 60;
  const trayHeight = 100;
  const trayY = height - trayHeight;
  const cols = state.config.cols;
  const rows = state.config.rows;
  const cellSize = Math.floor(
    Math.min(width / cols, (trayY - hudHeight) / rows)
  );
  const boardW = cellSize * cols;
  const boardX = Math.floor((width - boardW) / 2);
  const boardY = hudHeight + 4;
  const holdRect = { x: 16, y: trayY + 18, w: 64, h: 64 };
  return { cellSize, boardX, boardY, hudHeight, trayY, trayHeight, holdRect };
}

// ---- color helpers ----
function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lighten(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.round(c + (255 - c) * amt);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function darken(hex: string, amt: number): string {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.round(c * (1 - amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function isLight(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 168;
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  value: number,
  x: number,
  y: number,
  size: number
): void {
  const gap = size * 0.07;
  const tx = x + gap;
  const ty = y + gap;
  const ts = size - gap * 2;
  const r = ts * 0.24;
  const base = tileColor(value);

  // 影付きで本体（上明るく下暗いグラデ）
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.20)";
  ctx.shadowBlur = size * 0.12;
  ctx.shadowOffsetY = size * 0.06;
  const grad = ctx.createLinearGradient(tx, ty, tx, ty + ts);
  grad.addColorStop(0, lighten(base, 0.30));
  grad.addColorStop(0.55, base);
  grad.addColorStop(1, darken(base, 0.10));
  ctx.fillStyle = grad;
  roundRect(ctx, tx, ty, ts, ts, r);
  ctx.fill();
  ctx.restore();

  // 高ランクはオーラ発光
  if (value >= 64) {
    ctx.save();
    ctx.shadowColor = base;
    ctx.shadowBlur = 18;
    ctx.fillStyle = base;
    roundRect(ctx, tx, ty, ts, ts, r);
    ctx.fill();
    ctx.restore();
  }

  // 上面のハイライト（光沢）
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, tx + ts * 0.14, ty + ts * 0.1, ts * 0.72, ts * 0.26, ts * 0.14);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 数字（明るいタイルは濃い文字、暗いタイルは白）
  const textColor = isLight(base) ? "#6a4a1e" : "#ffffff";
  ctx.fillStyle = textColor;
  ctx.font = `700 ${Math.floor(ts * 0.42)}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 2;
  ctx.shadowOffsetY = 1;
  ctx.fillText(String(value), tx + ts / 2, ty + ts / 2 + ts * 0.02);
  ctx.restore();
}

// 空きマスの凹みソケット
function drawSocket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  const gap = size * 0.07;
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  roundRect(ctx, x + gap, y + gap, size - gap * 2, size - gap * 2, size * 0.24);
  ctx.fill();
}

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  best: number,
  layout: Layout,
  width: number,
  height: number,
  displayScore: number = state.score,
  anim?: AnimView
): void {
  // 背景（淡いグラデ）
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#fff7ee");
  bg.addColorStop(1, "#ffe7ef");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const { cellSize, boardX, boardY, trayY, holdRect } = layout;
  const rows = state.config.rows;
  const cols = state.config.cols;

  // HUD
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#9a7b86";
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText("SCORE", 18, 12);
  ctx.fillStyle = "#ff6f91";
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(`${Math.round(displayScore)}`, 18, 24);
  ctx.textAlign = "right";
  ctx.fillStyle = "#9a7b86";
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText("BEST", width - 18, 12);
  ctx.fillStyle = "#c79bb0";
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(`${best}`, width - 18, 24);

  // 盤面パネル（影付き）
  const pad = 8;
  ctx.save();
  ctx.shadowColor = "rgba(180,120,150,0.30)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  const panel = ctx.createLinearGradient(0, boardY, 0, boardY + rows * cellSize);
  panel.addColorStop(0, "#ffe9d6");
  panel.addColorStop(1, "#ffdcc4");
  ctx.fillStyle = panel;
  roundRect(ctx, boardX - pad, boardY - pad, cellSize * cols + pad * 2, cellSize * rows + pad * 2, 18);
  ctx.fill();
  ctx.restore();

  // ソケット（全マス）
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      drawSocket(ctx, boardX + c * cellSize, boardY + r * cellSize, cellSize);
    }
  }

  // タイル（アニメ中はアニメ盤面＋ポップ拡大、落下タイルを描く）
  const drawGrid = anim ? anim.grid : state.grid;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = drawGrid[r][c];
      if (v === EMPTY) continue;
      const scale = anim?.scales.get(`${r},${c}`) ?? 1;
      const s = cellSize * scale;
      const off = (cellSize - s) / 2;
      drawTile(ctx, v, boardX + c * cellSize + off, boardY + r * cellSize + off, s);
    }
  }
  if (anim?.falling) {
    const f = anim.falling;
    drawTile(ctx, f.value, boardX + f.col * cellSize, boardY + f.rowF * cellSize, cellSize);
  }

  // トレイ
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  // ストック枠（ソケット風）
  ctx.fillStyle = "rgba(150,110,130,0.12)";
  roundRect(ctx, holdRect.x, holdRect.y, holdRect.w, holdRect.h, 14);
  ctx.fill();
  ctx.fillStyle = "#a98a98";
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText("HOLD", holdRect.x + holdRect.w / 2, trayY + 4);
  if (state.supply.hold !== null) {
    drawTile(ctx, state.supply.hold, holdRect.x, holdRect.y, holdRect.w);
  }

  // 現在タイル（中央）
  const curSize = 66;
  const curX = Math.floor(width / 2 - curSize / 2);
  const curY = trayY + 18;
  ctx.fillStyle = "#a98a98";
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText("NEXT", curX + curSize / 2, trayY + 4);
  drawTile(ctx, state.supply.current, curX, curY, curSize);

  // 先読みキュー（右側に小さく）
  const previewSize = 36;
  let px = width - 16 - previewSize;
  const py = trayY + 34;
  for (let i = state.supply.queue.length - 1; i >= 0; i--) {
    drawTile(ctx, state.supply.queue[i], px, py, previewSize);
    px -= previewSize + 6;
  }

  // ビネット（最後に重ねる）
  const vg = ctx.createRadialGradient(
    width / 2, height * 0.42, height * 0.25,
    width / 2, height * 0.5, height * 0.72
  );
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(90,40,70,0.08)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
