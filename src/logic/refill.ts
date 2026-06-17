import { EMPTY, Grid, randomColor } from "./board";

// 重力適用後に空いているセル（各列の上側）へ新しいキャンディを補充し、盤面を常に満タンに保つ。
export function refill(grid: Grid, numColors: number, rng: () => number): void {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (grid[r][c] === EMPTY) {
        grid[r][c] = randomColor(numColors, rng);
      }
    }
  }
}
