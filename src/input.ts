import { GameState } from "./logic/game";
import { Layout } from "./render/renderer";

// キャンバス上の座標 → グリッド座標。盤面外なら null。
export function pointToCell(
  px: number,
  py: number,
  state: GameState,
  layout: Layout
): { row: number; col: number } | null {
  const { cellSize, boardX, boardY } = layout;
  const col = Math.floor((px - boardX) / cellSize);
  const row = Math.floor((py - boardY) / cellSize);
  if (row < 0 || row >= state.config.rows) return null;
  if (col < 0 || col >= state.config.cols) return null;
  return { row, col };
}

// canvas のクリック座標をデバイスピクセル比込みで取得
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
