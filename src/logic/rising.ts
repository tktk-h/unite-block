import { EMPTY, Grid, randomColor } from "./board";

export function wouldOverflow(grid: Grid): boolean {
  return grid[0].some((c) => c !== EMPTY);
}

export function riseOneRow(
  grid: Grid,
  numColors: number,
  rng: () => number
): void {
  const rows = grid.length;
  const cols = grid[0].length;
  // 各行を1つ上にずらす（参照共有を避けるためコピーする）
  for (let r = 0; r < rows - 1; r++) {
    grid[r] = grid[r + 1].slice();
  }
  // 最下段に新しいランダム行
  grid[rows - 1] = Array.from({ length: cols }, () =>
    randomColor(numColors, rng)
  );
}
