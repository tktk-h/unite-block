import { EMPTY, Grid } from "./board";

export type Coord = [number, number];

export function findCluster(grid: Grid, row: number, col: number): Coord[] {
  const color = grid[row][col];
  if (color === EMPTY) return [];

  const rows = grid.length;
  const cols = grid[0].length;
  const seen = new Set<string>();
  const stack: Coord[] = [[row, col]];
  const result: Coord[] = [];

  while (stack.length > 0) {
    const [r, c] = stack.pop()!;
    const key = `${r},${c}`;
    if (seen.has(key)) continue;
    if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
    if (grid[r][c] !== color) continue;
    seen.add(key);
    result.push([r, c]);
    stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
  }
  return result;
}

// 盤面に「まだ消せる塊（minCluster 以上）」が残っているか。
// 残っていなければゲーム終了。
export function hasMoves(grid: Grid, minCluster: number): boolean {
  const rows = grid.length;
  const cols = grid[0].length;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === EMPTY) continue;
      const color = grid[r][c];
      // 右と下だけ見れば、隣接ペアの存在は網羅できる
      if (c + 1 < cols && grid[r][c + 1] === color) {
        if (minCluster <= 2 || findCluster(grid, r, c).length >= minCluster) return true;
      }
      if (r + 1 < rows && grid[r + 1][c] === color) {
        if (minCluster <= 2 || findCluster(grid, r, c).length >= minCluster) return true;
      }
    }
  }
  return false;
}
