import { describe, it, expect } from "vitest";
import { DropAnimator } from "../src/dropanim";
import { EMPTY, Grid } from "../src/logic/board";

function plan() {
  const placed: Grid = [
    [EMPTY],
    [2],
    [2],
  ];
  const snapshots: Grid[] = [
    [[EMPTY], [EMPTY], [4]],
  ];
  const merges = [
    { value: 4, row: 2, col: 0, wave: 0, cells: [[1, 0], [2, 0]] as [number, number][] },
  ];
  return { placed, snapshots, merges };
}

describe("DropAnimator", () => {
  it("is active after start and finishes after enough time", () => {
    const a = new DropAnimator();
    a.start(plan(), 0, 0, 2); // col0, landedRow0, value2
    expect(a.active()).toBe(true);
    for (let i = 0; i < 200; i++) a.update(16);
    expect(a.active()).toBe(false);
  });

  it("reports each wave once as it is shown", () => {
    const a = new DropAnimator();
    a.start(plan(), 0, 0, 2);
    const shown: number[] = [];
    for (let i = 0; i < 200; i++) {
      a.update(16);
      shown.push(...a.takeShownWaves());
    }
    expect(shown).toContain(0);
    expect(shown.filter((w) => w === 0).length).toBe(1); // 一度だけ
  });

  it("exposes a grid to draw while active", () => {
    const a = new DropAnimator();
    a.start(plan(), 0, 0, 2);
    a.update(16);
    expect(Array.isArray(a.drawGrid())).toBe(true);
  });
});
