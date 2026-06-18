import { describe, it, expect } from "vitest";
import { planDrop } from "../src/dropplan";
import { EMPTY, Grid } from "../src/logic/board";
import { DEFAULT_CONFIG } from "../src/config";

const cfg = { ...DEFAULT_CONFIG, comboStep: 0.5 };

describe("planDrop", () => {
  it("places the tile and records snapshots for the resulting cascade", () => {
    const before: Grid = [
      [EMPTY],
      [2],
      [2],
    ];
    const plan = planDrop(before, 0, 0, 2, cfg); // col0 の row0 に 2
    expect(plan.placed[0][0]).toBe(2);
    // before は壊さない
    expect(before[0][0]).toBe(EMPTY);
    // 連鎖が起きるのでスナップショットが1つ以上
    expect(plan.snapshots.length).toBeGreaterThan(0);
    // merges に wave 付き
    expect(plan.merges.every((m) => typeof m.wave === "number")).toBe(true);
  });

  it("produces no snapshots when nothing merges", () => {
    const before: Grid = [
      [EMPTY],
      [4],
    ];
    const plan = planDrop(before, 0, 0, 2, cfg);
    expect(plan.snapshots.length).toBe(0);
    expect(plan.merges.length).toBe(0);
  });
});
