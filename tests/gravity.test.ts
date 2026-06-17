import { describe, it, expect } from "vitest";
import { applyGravity } from "../src/logic/gravity";
import { EMPTY, Grid } from "../src/logic/board";

describe("applyGravity", () => {
  it("drops non-empty cells to the bottom of each column", () => {
    const g: Grid = [
      [EMPTY, EMPTY],
      [EMPTY, 1],
      [2, EMPTY],
    ];
    applyGravity(g);
    expect(g).toEqual([
      [EMPTY, EMPTY],
      [EMPTY, EMPTY],
      [2, 1],
    ]);
  });

  it("keeps relative order within a column", () => {
    const g: Grid = [
      [0],
      [EMPTY],
      [1],
    ];
    applyGravity(g);
    expect(g).toEqual([[EMPTY], [0], [1]]);
  });
});
