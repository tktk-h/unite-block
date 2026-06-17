import { EMPTY, Grid } from "./board";

export function applyGravity(grid: Grid): void {
  const rows = grid.length;
  const cols = grid[0].length;
  for (let c = 0; c < cols; c++) {
    // 列の非空セルを下から順に詰める
    let writeRow = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      if (grid[r][c] !== EMPTY) {
        const v = grid[r][c];
        grid[r][c] = EMPTY;
        grid[writeRow][c] = v;
        writeRow--;
      }
    }
  }
}
