import { describe, it, expect } from "vitest";
import { createGame, tapCell, tick } from "../src/logic/game";
import { DEFAULT_CONFIG } from "../src/config";
import { EMPTY } from "../src/logic/board";

function constRng(v: number) {
  return () => v;
}

describe("game", () => {
  it("ignores a tap on a cluster smaller than minCluster", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    // 単独セルを作る: 盤面を上書きして孤立色にする
    state.grid = state.grid.map((row) => row.map(() => 0));
    state.grid[0][0] = 1; // 孤立（minCluster=2 未満）
    const before = state.score;
    const { state: next, event } = tapCell(state, 0, 0);
    expect(event).toBeNull();
    expect(next.score).toBe(before);
  });

  it("clears a cluster, adds exponential score, and applies gravity", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    // 全マス色0にして、左下2x1の塊をタップ
    state.grid = state.grid.map((row) => row.map(() => 0));
    const { state: next, event } = tapCell(state, DEFAULT_CONFIG.rows - 1, 0);
    expect(event).not.toBeNull();
    expect(next.score).toBeGreaterThan(0);
    // 一番上の行は重力で空になっている（全消し→落下後、上は空）
    expect(next.grid[0].every((c) => c === EMPTY)).toBe(true);
  });

  it("rises after the interval elapses and increments riseCount", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    const { state: next, risen } = tick(state, DEFAULT_CONFIG.riseIntervalMs + 1);
    expect(risen).toBe(true);
    expect(next.riseCount).toBe(1);
  });

  it("ends the game when a rise would overflow the top", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    // 盤面を全マス埋める（上端に到達）
    state.grid = state.grid.map((row) => row.map(() => 0));
    const { state: next, over } = tick(state, DEFAULT_CONFIG.riseIntervalMs + 1);
    expect(over).toBe(true);
    expect(next.over).toBe(true);
  });

  it("does not advance once the game is over", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    state.over = true;
    const { event } = tapCell(state, DEFAULT_CONFIG.rows - 1, 0);
    expect(event).toBeNull();
  });
});
