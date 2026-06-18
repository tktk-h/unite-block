import { GameState } from "./logic/game";
import { Layout } from "./render/renderer";

export function canvasPoint(
  canvas: HTMLCanvasElement,
  ev: PointerEvent
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (ev.clientX - rect.left) * scaleX,
    y: (ev.clientY - rect.top) * scaleY,
  };
}

// 盤面のタップ位置から列番号を返す。盤面外なら null。
export function pointToColumn(
  px: number,
  py: number,
  state: GameState,
  layout: Layout
): number | null {
  const { cellSize, boardX, boardY } = layout;
  const rows = state.config.rows;
  const cols = state.config.cols;
  if (py < boardY || py > boardY + rows * cellSize) return null;
  const col = Math.floor((px - boardX) / cellSize);
  if (col < 0 || col >= cols) return null;
  return col;
}

// ストック枠をタップしたか。
export function isHoldTap(px: number, py: number, layout: Layout): boolean {
  const r = layout.holdRect;
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}
