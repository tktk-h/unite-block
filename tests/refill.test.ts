import { describe, it, expect } from "vitest";
import { refill } from "../src/logic/refill";
import { EMPTY, Grid } from "../src/logic/board";

describe("refill", () => {
  it("fills every EMPTY cell so the board is full", () => {
    const g: Grid = [
      [EMPTY, 2],
      [1, EMPTY],
    ];
    refill(g, 3, () => 0);
    expect(g.flat().every((c) => c !== EMPTY)).toBe(true);
  });

  it("does not change cells that already have a color", () => {
    const g: Grid = [[2, 1]];
    refill(g, 3, () => 0);
    expect(g).toEqual([[2, 1]]);
  });
});
