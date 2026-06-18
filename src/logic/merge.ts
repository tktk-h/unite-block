import { GameConfig } from "../config";
import { EMPTY, Grid } from "./board";
import { findCluster, Coord } from "./clusters";
import { applyGravity } from "./gravity";

// 盤面の同値連結塊（サイズ minSize 以上）をすべて返す。
export function findAllGroups(grid: Grid, minSize: number): Coord[][] {
  const rows = grid.length;
  const cols = grid[0].length;
  const seen = new Set<string>();
  const groups: Coord[][] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === EMPTY) continue;
      if (seen.has(`${r},${c}`)) continue;
      const cluster = findCluster(grid, r, c);
      for (const [cr, cc] of cluster) seen.add(`${cr},${cc}`);
      if (cluster.length >= minSize) groups.push(cluster);
    }
  }
  return groups;
}

export interface MergeResult {
  gained: number;
  merges: { value: number; row: number; col: number }[]; // 演出用イベント
  maxTile: number; // 解決後の盤面で最大のタイル値（0 = 空）
}

// 着地後の盤面を、塊が無くなるまで合体＆重力で解決する（破壊的更新）。
export function resolveMerges(grid: Grid, cfg: GameConfig): MergeResult {
  let gained = 0;
  const merges: { value: number; row: number; col: number }[] = [];
  let wave = 0;

  for (;;) {
    const groups = findAllGroups(grid, 2);
    if (groups.length === 0) break;

    const multiplier = 1 + wave * cfg.comboStep;
    for (const group of groups) {
      const value = grid[group[0][0]][group[0][1]];
      const newValue = value * 2;
      // 最下（row 最大、同率は col 最小）のセルに新タイルを残す
      let lowest: Coord = group[0];
      for (const cell of group) {
        if (cell[0] > lowest[0] || (cell[0] === lowest[0] && cell[1] < lowest[1])) {
          lowest = cell;
        }
      }
      for (const [r, c] of group) grid[r][c] = EMPTY;
      grid[lowest[0]][lowest[1]] = newValue;
      gained += newValue * multiplier;
      merges.push({ value: newValue, row: lowest[0], col: lowest[1] });
    }

    applyGravity(grid);
    wave++;
  }

  let maxTile = 0;
  for (const row of grid) for (const c of row) if (c > maxTile) maxTile = c;

  return { gained, merges, maxTile };
}
