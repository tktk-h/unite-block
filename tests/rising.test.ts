import { describe, it, expect } from "vitest";
import { wouldOverflow, riseOneRow } from "../src/logic/rising";
import { EMPTY, Grid } from "../src/logic/board";

describe("rising", () => {
  it("wouldOverflow is true when the top row has any block", () => {
    const full: Grid = [
      [0, EMPTY],
      [1, 2],
    ];
    expect(wouldOverflow(full)).toBe(true);
  });

  it("wouldOverflow is false when the top row is all empty", () => {
    const ok: Grid = [
      [EMPTY, EMPTY],
      [1, 2],
    ];
    expect(wouldOverflow(ok)).toBe(false);
  });

  it("shifts every row up by one and adds a new bottom row", () => {
    const g: Grid = [
      [EMPTY, EMPTY],
      [0, 1],
    ];
    riseOneRow(g, 1, () => 0); // 色数1 → 新行は全部色0
    expect(g).toEqual([
      [0, 1],
      [0, 0],
    ]);
  });
});
