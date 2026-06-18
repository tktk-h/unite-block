import { EMPTY, Cell, Grid } from "./board";

// 完全に空になった列を取り除き、残りの列を左に詰める。
// （重力で下詰めした後に呼ぶ。孤立した隙間や端の凸凹を防ぐ）
export function collapseColumns(grid: Grid): void {
  const rows = grid.length;
  const cols = grid[0].length;

  const nonEmptyCols: number[] = [];
  for (let c = 0; c < cols; c++) {
    let has = false;
    for (let r = 0; r < rows; r++) {
      if (grid[r][c] !== EMPTY) {
        has = true;
        break;
      }
    }
    if (has) nonEmptyCols.push(c);
  }

  for (let r = 0; r < rows; r++) {
    const newRow: Cell[] = nonEmptyCols.map((c) => grid[r][c]);
    while (newRow.length < cols) newRow.push(EMPTY);
    grid[r] = newRow;
  }
}
