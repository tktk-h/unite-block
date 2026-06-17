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
