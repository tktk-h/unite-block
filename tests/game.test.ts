import { describe, it, expect } from "vitest";
import { createGame, tapCell, tick } from "../src/logic/game";
import { DEFAULT_CONFIG } from "../src/config";
import { EMPTY } from "../src/logic/board";

function constRng(v: number) {
  return () => v;
}

describe("game", () => {
  it("starts with a completely full board and the full timer", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    expect(state.grid.flat().every((c) => c !== EMPTY)).toBe(true);
    expect(state.timeLeftMs).toBe(DEFAULT_CONFIG.gameDurationMs);
  });

  it("ignores a tap on a cluster smaller than minCluster", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    state.grid = state.grid.map((row) => row.map(() => 0));
    state.grid[0][0] = 1; // 孤立（minCluster=2 未満）
    const before = state.score;
    const { event } = tapCell(state, 0, 0);
    expect(event).toBeNull();
    expect(state.score).toBe(before);
  });

  it("clears a cluster, adds score, and refills so the board stays full", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    state.grid = state.grid.map((row) => row.map(() => 0)); // 全マス同色
    const { state: next, event } = tapCell(state, DEFAULT_CONFIG.rows - 1, 0);
    expect(event).not.toBeNull();
    expect(next.score).toBeGreaterThan(0);
    // 消去→落下→補充で盤面は満タンに戻る
    expect(next.grid.flat().every((c) => c !== EMPTY)).toBe(true);
  });

  it("counts down the timer without ending while time remains", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    const { state: next, over } = tick(state, 1000);
    expect(over).toBe(false);
    expect(next.timeLeftMs).toBe(DEFAULT_CONFIG.gameDurationMs - 1000);
  });

  it("ends the game when time runs out", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    const { state: next, over } = tick(state, DEFAULT_CONFIG.gameDurationMs + 1);
    expect(over).toBe(true);
    expect(next.over).toBe(true);
    expect(next.timeLeftMs).toBe(0);
  });

  it("does not advance once the game is over", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    state.over = true;
    const { event } = tapCell(state, DEFAULT_CONFIG.rows - 1, 0);
    expect(event).toBeNull();
  });
});
