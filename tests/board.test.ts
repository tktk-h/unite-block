import { describe, it, expect } from "vitest";
import {
  EMPTY,
  createEmptyGrid,
  cloneGrid,
  randomColor,
  createFullGrid,
  isBoardEmpty,
} from "../src/logic/board";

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

  it("fills every cell of a full grid", () => {
    const g = createFullGrid(4, 3, 5, () => 0);
    expect(g.length).toBe(4);
    expect(g[0].length).toBe(3);
    expect(g.flat().every((c) => c !== EMPTY)).toBe(true);
  });

  it("isBoardEmpty is true only when every cell is EMPTY", () => {
    expect(isBoardEmpty(createEmptyGrid(2, 2))).toBe(true);
    expect(isBoardEmpty([[EMPTY, 1]])).toBe(false);
  });
});
