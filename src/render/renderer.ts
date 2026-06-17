import { GameState } from "../logic/game";
import { EMPTY } from "../logic/board";
import { PALETTE } from "../config";
import { feverActive } from "../logic/fever";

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
  // 背景（フィーバー中は色を変える）
  ctx.fillStyle = feverActive(state.fever) ? "#fff0f5" : "#fff4e6";
  ctx.fillRect(0, 0, width, height);

  // HUD
  ctx.fillStyle = "#ff7a59";
  ctx.font = "bold 22px sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(`SCORE ${state.score}`, 14, 12);
  ctx.fillStyle = "#999";
  ctx.font = "14px sans-serif";
  ctx.fillText(`BEST ${best}`, 14, 40);

  // フィーバーゲージ
  const gaugeW = 120;
  const gaugeX = width - gaugeW - 14;
  ctx.fillStyle = "#f0e0c0";
  ctx.fillRect(gaugeX, 20, gaugeW, 14);
  const ratio = feverActive(state.fever)
    ? 1
    : Math.min(1, state.fever.gauge / state.config.feverMax);
  ctx.fillStyle = feverActive(state.fever) ? "#ff2d95" : "#ffd24c";
  ctx.fillRect(gaugeX, 20, gaugeW * ratio, 14);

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
