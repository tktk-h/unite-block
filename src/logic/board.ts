export type Cell = number; // -1 = 空, 0..n-1 = 色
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

export function randomColor(numColors: number, rng: () => number): Cell {
  return Math.min(numColors - 1, Math.floor(rng() * numColors));
}

export function isBoardEmpty(grid: Grid): boolean {
  return grid.every((row) => row.every((c) => c === EMPTY));
}

export function createFullGrid(
  rows: number,
  cols: number,
  numColors: number,
  rng: () => number
): Grid {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => randomColor(numColors, rng))
  );
}
