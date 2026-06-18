import { GameConfig } from "../config";
import { EMPTY, Grid, cloneGrid } from "./board";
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

export interface MergeEvent {
  value: number; // 合体後の数字
  row: number; // 合体先セル
  col: number;
  wave: number; // カスケード段
  cells: [number, number][]; // 巻き込まれた全セル（演出用）
}

export interface MergeResult {
  gained: number;
  merges: MergeEvent[]; // 演出用イベント
  maxTile: number; // 解決後の盤面で最大のタイル値（0 = 空）
}

// 着地後の盤面を、塊が無くなるまで合体＆重力で解決する（破壊的更新）。
// preferred: 着地セル。最初の合体（wave 0）で、このセルを含む塊はここに合体タイルを残す
//（＝落とした列・位置に寄せる）。以降のカスケードは「最下→最左」の既定ルール。
export function resolveMerges(
  grid: Grid,
  cfg: GameConfig,
  preferred: Coord | null = null,
  snapshots?: Grid[]
): MergeResult {
  let gained = 0;
  const merges: MergeEvent[] = [];
  let wave = 0;

  for (;;) {
    const groups = findAllGroups(grid, 2);
    if (groups.length === 0) break;

    const multiplier = 1 + wave * cfg.comboStep;
    for (const group of groups) {
      const value = grid[group[0][0]][group[0][1]];
      // n 個つながったら 値 × 2^(n-1)（たくさん繋げるほど大きく育つ）
      const newValue = value * Math.pow(2, group.length - 1);

      // 合体タイルを残すセルを決める
      let target: Coord;
      const usePreferred =
        wave === 0 &&
        preferred !== null &&
        group.some((c) => c[0] === preferred[0] && c[1] === preferred[1]);
      if (usePreferred) {
        target = preferred as Coord;
      } else {
        // 既定: 最下（row 最大、同率は col 最小）
        target = group[0];
        for (const cell of group) {
          if (cell[0] > target[0] || (cell[0] === target[0] && cell[1] < target[1])) {
            target = cell;
          }
        }
      }

      for (const [r, c] of group) grid[r][c] = EMPTY;
      grid[target[0]][target[1]] = newValue;
      gained += newValue * multiplier;
      merges.push({
        value: newValue,
        row: target[0],
        col: target[1],
        wave,
        cells: group.map((c) => [c[0], c[1]] as [number, number]),
      });
    }

    applyGravity(grid);
    if (snapshots) snapshots.push(cloneGrid(grid));
    wave++;
  }

  let maxTile = 0;
  for (const row of grid) for (const c of row) if (c > maxTile) maxTile = c;

  return { gained, merges, maxTile };
}
