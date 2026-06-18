import { cloneGrid, Grid } from "./logic/board";
import { resolveMerges } from "./logic/merge";
import { GameConfig } from "./config";

export interface DropPlan {
  placed: Grid; // タイルを置いた直後（合体前）
  snapshots: Grid[]; // 各wave後の盤面
  merges: { value: number; row: number; col: number; wave: number }[];
}

// before（落下前の盤面）に value を (row,col) へ置いた場合の合体過程を再現する。
// 実ゲーム状態は変更しない（純粋）。
export function planDrop(
  before: Grid,
  col: number,
  row: number,
  value: number,
  cfg: GameConfig
): DropPlan {
  const placed = cloneGrid(before);
  placed[row][col] = value;
  const work = cloneGrid(placed);
  const snapshots: Grid[] = [];
  const res = resolveMerges(work, cfg, [row, col], snapshots);
  return { placed, snapshots, merges: res.merges };
}
