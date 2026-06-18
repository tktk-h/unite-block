import { describe, it, expect } from "vitest";
import {
  EMPTY,
  createEmptyGrid,
  cloneGrid,
  lowestEmptyRow,
  isBoardFull,
} from "../src/logic/board";
import { Grid } from "../src/logic/board";

describe("board", () => {
  it("creates an empty grid filled with EMPTY", () => {
    const g = createEmptyGrid(3, 2);
    expect(g.length).toBe(3);
    expect(g[0].length).toBe(2);
    expect(g.flat().every((c) => c === EMPTY)).toBe(true);
  });

  it("clones without sharing references", () => {
    const g = createEmptyGrid(2, 2);
    const c = cloneGrid(g);
    c[0][0] = 2;
    expect(g[0][0]).toBe(EMPTY);
  });

  it("lowestEmptyRow returns the lowest empty cell in a column, or -1 if full", () => {
    const g: Grid = [
      [EMPTY, EMPTY],
      [EMPTY, 2],
      [4, 8],
    ];
    expect(lowestEmptyRow(g, 0)).toBe(1); // col0: row2 埋, row1 空 → 1
    expect(lowestEmptyRow(g, 1)).toBe(0); // col1: row1,2 埋 → 0
    const full: Grid = [[2], [4]];
    expect(lowestEmptyRow(full, 0)).toBe(-1);
  });

  it("isBoardFull is true only when no EMPTY cell remains", () => {
    expect(isBoardFull([[2, 4], [8, 16]])).toBe(true);
    expect(isBoardFull([[2, EMPTY]])).toBe(false);
  });
});
