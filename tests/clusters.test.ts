import { describe, it, expect } from "vitest";
import { findCluster } from "../src/logic/clusters";
import { EMPTY, Grid } from "../src/logic/board";

describe("findCluster", () => {
  it("returns connected same-color cells (4-directional)", () => {
    const g: Grid = [
      [0, 0, 1],
      [1, 0, 1],
      [2, 2, 2],
    ];
    const cluster = findCluster(g, 0, 0);
    // (0,0)(0,1)(1,1) が同色0で連結
    expect(cluster.sort()).toEqual(
      [
        [0, 0],
        [0, 1],
        [1, 1],
      ].sort()
    );
  });

  it("does not connect diagonally", () => {
    const g: Grid = [
      [0, 1],
      [1, 0],
    ];
    expect(findCluster(g, 0, 0)).toEqual([[0, 0]]);
  });

  it("returns empty array for an EMPTY cell", () => {
    const g: Grid = [[EMPTY, 0]];
    expect(findCluster(g, 0, 0)).toEqual([]);
  });
});
