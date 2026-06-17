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

export function createInitialGrid(
  rows: number,
  cols: number,
  filledRows: number,
  numColors: number,
  rng: () => number
): Grid {
  const grid = createEmptyGrid(rows, cols);
  for (let r = rows - filledRows; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      grid[r][c] = randomColor(numColors, rng);
    }
  }
  return grid;
}
