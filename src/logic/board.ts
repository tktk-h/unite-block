export type Cell = number; // -1 = 空, 2/4/8/... = タイル値
export const EMPTY: Cell = -1;
export type Grid = Cell[][]; // grid[row][col], row 0 = 上端

export function createEmptyGrid(rows: number, cols: number): Grid {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => EMPTY)
  );
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

// 列 col の中で一番下の空きセルの行番号。満杯なら -1。
export function lowestEmptyRow(grid: Grid, col: number): number {
  for (let r = grid.length - 1; r >= 0; r--) {
    if (grid[r][col] === EMPTY) return r;
  }
  return -1;
}

export function isBoardFull(grid: Grid): boolean {
  return grid.every((row) => row.every((c) => c !== EMPTY));
}
