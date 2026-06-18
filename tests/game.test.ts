import { describe, it, expect } from "vitest";
import { createGame, tapCell, currentMultiplier } from "../src/logic/game";
import { DEFAULT_CONFIG } from "../src/config";

function constRng(v: number) {
  return () => v;
}

// 小さな決定的盤面でロジックを検証するための設定
const smallCfg = { ...DEFAULT_CONFIG, cols: 2, rows: 2, colors: 3 };

describe("game", () => {
  it("starts not over on a fresh full board with score 0 and ×1", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0)); // 全マス同色 → 手が大量
    expect(state.over).toBe(false);
    expect(state.score).toBe(0);
    expect(currentMultiplier(state)).toBe(1);
  });

  it("ignores a tap on a cluster smaller than minCluster", () => {
    const state = createGame(smallCfg, constRng(0));
    state.grid = [
      [0, 1],
      [2, 1],
    ]; // (0,0)=0 は孤立
    state.over = false;
    const before = state.score;
    const { event } = tapCell(state, 0, 0);
    expect(event).toBeNull();
    expect(state.score).toBe(before);
  });

  it("clears a cluster and adds score", () => {
    const state = createGame(smallCfg, constRng(0));
    state.grid = [
      [0, 0],
      [1, 2],
    ];
    state.over = false;
    state.score = 0;
    const { state: next, event } = tapCell(state, 0, 0);
    expect(event).not.toBeNull();
    expect(next.score).toBeGreaterThan(0);
  });

  it("grows the score multiplier as cells are cleared", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    state.grid = state.grid.map((row) => row.map(() => 0)); // 全マス同色
    state.over = false;
    tapCell(state, DEFAULT_CONFIG.rows - 1, 0);
    expect(state.combo).toBeGreaterThan(0);
    expect(currentMultiplier(state)).toBeGreaterThan(1);
  });

  it("ends the game when no clearable groups remain after a clear", () => {
    const state = createGame(smallCfg, constRng(0));
    state.grid = [
      [0, 0],
      [1, 2],
    ];
    state.over = false;
    const { state: next, event } = tapCell(state, 0, 0);
    expect(event).not.toBeNull();
    expect(next.over).toBe(true);
    expect(next.cleared).toBe(false);
  });

  it("awards the full-clear bonus and marks cleared when the board is emptied", () => {
    const state = createGame(smallCfg, constRng(0));
    state.grid = [
      [0, 0],
      [0, 0],
    ];
    state.over = false;
    state.score = 0;
    const { state: next, event } = tapCell(state, 0, 0);
    expect(event!.fullClear).toBe(true);
    expect(next.cleared).toBe(true);
    expect(next.over).toBe(true);
    expect(next.score).toBeGreaterThanOrEqual(smallCfg.fullClearBonus);
  });

  it("does not advance once the game is over", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    state.over = true;
    const { event } = tapCell(state, 0, 0);
    expect(event).toBeNull();
  });
});
