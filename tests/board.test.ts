import { describe, it, expect } from "vitest";
import {
  EMPTY,
  createEmptyGrid,
  cloneGrid,
  randomColor,
  createInitialGrid,
} from "../src/logic/board";

// 決定的な擬似乱数（テスト用）
function seqRng(values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

describe("board", () => {
  it("creates an empty grid of the right shape filled with EMPTY", () => {
    const g = createEmptyGrid(3, 2);
    expect(g.length).toBe(3);
    expect(g[0].length).toBe(2);
    expect(g.flat().every((c) => c === EMPTY)).toBe(true);
  });

  it("clones a grid without sharing references", () => {
    const g = createEmptyGrid(2, 2);
    const c = cloneGrid(g);
    c[0][0] = 1;
    expect(g[0][0]).toBe(EMPTY);
  });

  it("randomColor returns an int in [0, numColors)", () => {
    expect(randomColor(4, () => 0)).toBe(0);
    expect(randomColor(4, () => 0.999)).toBe(3);
  });

  it("fills only the bottom N rows in the initial grid", () => {
    const g = createInitialGrid(4, 2, 2, 3, seqRng([0.1]));
    // 上2行は空、下2行は埋まっている
    expect(g[0].every((c) => c === EMPTY)).toBe(true);
    expect(g[1].every((c) => c === EMPTY)).toBe(true);
    expect(g[2].every((c) => c !== EMPTY)).toBe(true);
    expect(g[3].every((c) => c !== EMPTY)).toBe(true);
  });
});
