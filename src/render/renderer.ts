import { GameState } from "../logic/game";
import { EMPTY, Grid } from "../logic/board";
import { tileColor } from "../config";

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
  const hudHeight = 56;
  const trayHeight = 96;
  const trayY = height - trayHeight;
  const cols = state.config.cols;
  const rows = state.config.rows;
  const cellSize = Math.floor(
    Math.min(width / cols, (trayY - hudHeight) / rows)
  );
  const boardW = cellSize * cols;
  const boardX = Math.floor((width - boardW) / 2);
  const boardY = hudHeight;
  const holdRect = { x: 14, y: trayY + 16, w: 64, h: 64 };
  return { cellSize, boardX, boardY, hudHeight, trayY, trayHeight, holdRect };
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  value: number,
  x: number,
  y: number,
  size: number
): void {
  const gap = 2;
  ctx.fillStyle = tileColor(value);
  roundRect(ctx, x + gap, y + gap, size - gap * 2, size - gap * 2, 8);
  ctx.fill();
  // ハイランクは発光（育ちの可視化の素）
  if (value >= 64) {
    ctx.save();
    ctx.shadowColor = tileColor(value);
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#3a2b1a";
  ctx.font = `bold ${Math.floor(size * 0.4)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), x + size / 2, y + size / 2 + 1);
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
  ctx.fillStyle = "#fff4e6";
  ctx.fillRect(0, 0, width, height);

  // HUD
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ff7a59";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(`SCORE ${Math.round(displayScore)}`, 14, 12);
  ctx.textAlign = "right";
  ctx.fillStyle = "#999";
  ctx.font = "14px sans-serif";
  ctx.fillText(`BEST ${best}`, width - 14, 18);

  // 盤面の枠
  const { cellSize, boardX, boardY, trayY, holdRect } = layout;
  const rows = state.config.rows;
  const cols = state.config.cols;
  ctx.fillStyle = "#ffe3c2";
  roundRect(ctx, boardX - 4, boardY - 4, cellSize * cols + 8, cellSize * rows + 8, 12);
  ctx.fill();

  // タイル（アニメ中はアニメ用の盤面＋ポップ拡大、落下タイルを描く）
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

  // トレイ: ストック | 現在 | 先読み
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  // ストック枠
  ctx.fillStyle = "#f0e0c0";
  roundRect(ctx, holdRect.x, holdRect.y, holdRect.w, holdRect.h, 10);
  ctx.fill();
  ctx.fillStyle = "#b5895f";
  ctx.font = "11px sans-serif";
  ctx.fillText("HOLD", holdRect.x + holdRect.w / 2, trayY + 4);
  if (state.supply.hold !== null) {
    drawTile(ctx, state.supply.hold, holdRect.x, holdRect.y, holdRect.w);
  }

  // 現在タイル（中央）
  const curSize = 64;
  const curX = Math.floor(width / 2 - curSize / 2);
  const curY = trayY + 16;
  ctx.fillStyle = "#999";
  ctx.font = "11px sans-serif";
  ctx.fillText("NEXT", curX + curSize / 2, trayY + 4);
  drawTile(ctx, state.supply.current, curX, curY, curSize);

  // 先読みキュー（右側に小さく）
  const previewSize = 34;
  let px = width - 14 - previewSize;
  const py = trayY + 30;
  for (let i = state.supply.queue.length - 1; i >= 0; i--) {
    drawTile(ctx, state.supply.queue[i], px, py, previewSize);
    px -= previewSize + 4;
  }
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
