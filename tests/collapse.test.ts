import { describe, it, expect } from "vitest";
import { collapseColumns } from "../src/logic/collapse";
import { EMPTY, Grid } from "../src/logic/board";

describe("collapseColumns", () => {
  it("removes fully-empty columns and packs the rest to the left", () => {
    const g: Grid = [
      [EMPTY, 1, EMPTY],
      [EMPTY, 2, EMPTY],
    ];
    collapseColumns(g);
    expect(g).toEqual([
      [1, EMPTY, EMPTY],
      [2, EMPTY, EMPTY],
    ]);
  });

  it("keeps a board with no empty columns unchanged", () => {
    const g: Grid = [
      [1, 2],
      [3, 4],
    ];
    collapseColumns(g);
    expect(g).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });
});
