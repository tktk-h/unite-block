import { GameState, currentMultiplier } from "../logic/game";
import { EMPTY } from "../logic/board";
import { PALETTE } from "../config";

export interface Layout {
  cellSize: number;
  boardX: number;
  boardY: number;
  hudHeight: number;
}

export function computeLayout(
  state: GameState,
  width: number,
  height: number
): Layout {
  const hudHeight = 70;
  const cols = state.config.cols;
  const rows = state.config.rows;
  const cellSize = Math.floor(
    Math.min(width / cols, (height - hudHeight) / rows)
  );
  const boardW = cellSize * cols;
  const boardX = Math.floor((width - boardW) / 2);
  const boardY = hudHeight;
  return { cellSize, boardX, boardY, hudHeight };
}

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  best: number,
  layout: Layout,
  width: number,
  height: number
): void {
  ctx.fillStyle = "#fff4e6";
  ctx.fillRect(0, 0, width, height);

  // HUD
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ff7a59";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(`SCORE ${state.score}`, 14, 12);
  ctx.fillStyle = "#999";
  ctx.font = "14px sans-serif";
  ctx.fillText(`BEST ${best}`, 14, 40);

  // コンボ倍率（消し続けるほど伸びる）
  const mult = currentMultiplier(state);
  ctx.textAlign = "right";
  ctx.fillStyle = mult >= 2 ? "#ff2d95" : "#ffb000";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(`×${mult.toFixed(2)}`, width - 14, 10);
  ctx.fillStyle = "#999";
  ctx.font = "12px sans-serif";
  ctx.fillText("COMBO", width - 14, 42);
  ctx.textAlign = "left";

  // 盤面
  const { cellSize, boardX, boardY } = layout;
  const gap = 2;
  for (let r = 0; r < state.config.rows; r++) {
    for (let c = 0; c < state.config.cols; c++) {
      const cell = state.grid[r][c];
      if (cell === EMPTY) continue;
      const x = boardX + c * cellSize;
      const y = boardY + r * cellSize;
      ctx.fillStyle = PALETTE[cell % PALETTE.length];
      roundRect(ctx, x + gap, y + gap, cellSize - gap * 2, cellSize - gap * 2, 8);
      ctx.fill();
    }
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
