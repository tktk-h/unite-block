import { GameConfig } from "../config";
import { EMPTY, Grid, cloneGrid } from "./board";
import { findCluster, Coord } from "./clusters";

// 各列で非空セルを下に詰める。created（合体で新しく生まれたセル）は、
// 落下後の新しい位置を fresh として返す（次の連鎖で合体先に優先するため）。
function applyGravityTracked(grid: Grid, created: Coord[]): Set<string> {
  const createdSet = new Set(created.map((c) => `${c[0]},${c[1]}`));
  const rows = grid.length;
  const cols = grid[0].length;
  const fresh = new Set<string>();
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      if (grid[r][c] !== EMPTY) {
        const wasCreated = createdSet.has(`${r},${c}`);
        const v = grid[r][c];
        grid[r][c] = EMPTY;
        grid[write][c] = v;
        if (wasCreated) fresh.add(`${write},${c}`);
        write--;
      }
    }
  }
  return fresh;
}

// 塊の合体先セルを決める。
// 優先順位: wave0 の preferred（落とした位置）→ 直前に新しく生まれたセル（fresh）→ 最下・最左。
function pickTarget(
  group: Coord[],
  wave: number,
  preferred: Coord | null,
  fresh: Set<string>
): Coord {
  if (
    wave === 0 &&
    preferred !== null &&
    group.some((c) => c[0] === preferred[0] && c[1] === preferred[1])
  ) {
    return preferred;
  }
  const freshCells = group.filter((c) => fresh.has(`${c[0]},${c[1]}`));
  const pool = freshCells.length > 0 ? freshCells : group;
  // 最下（row 最大、同率は col 最小）
  let target = pool[0];
  for (const cell of pool) {
    if (cell[0] > target[0] || (cell[0] === target[0] && cell[1] < target[1])) {
      target = cell;
    }
  }
  return target;
}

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
// preferred: 着地セル。最初の合体（wave 0）はここに寄せる（落とした位置）。
// 連鎖（wave>=1）では「直前に新しく生まれたタイル」に寄せる（古い側でなく新しい側へ）。
export function resolveMerges(
  grid: Grid,
  cfg: GameConfig,
  preferred: Coord | null = null,
  snapshots?: Grid[]
): MergeResult {
  let gained = 0;
  const merges: MergeEvent[] = [];
  let wave = 0;
  let fresh = new Set<string>(); // 直前のwaveで新しく生まれたセル

  for (;;) {
    const groups = findAllGroups(grid, 2);
    if (groups.length === 0) break;

    const multiplier = 1 + wave * cfg.comboStep;
    const created: Coord[] = [];
    for (const group of groups) {
      const value = grid[group[0][0]][group[0][1]];
      // n 個つながったら 値 × 2^(n-1)（たくさん繋げるほど大きく育つ）
      const newValue = value * Math.pow(2, group.length - 1);

      const target = pickTarget(group, wave, preferred, fresh);

      for (const [r, c] of group) grid[r][c] = EMPTY;
      grid[target[0]][target[1]] = newValue;
      gained += newValue * multiplier;
      created.push(target);
      merges.push({
        value: newValue,
        row: target[0],
        col: target[1],
        wave,
        cells: group.map((c) => [c[0], c[1]] as [number, number]),
      });
    }

    fresh = applyGravityTracked(grid, created);
    if (snapshots) snapshots.push(cloneGrid(grid));
    wave++;
  }

  let maxTile = 0;
  for (const row of grid) for (const c of row) if (c > maxTile) maxTile = c;

  return { gained, merges, maxTile };
}
