import { describe, it, expect } from "vitest";
import { createGame, dropInColumn, hold } from "../src/logic/game";
import { DEFAULT_CONFIG } from "../src/config";
import { EMPTY } from "../src/logic/board";

// 常に spawnValues[0] (=2) を返す決定的 rng
const rng2 = () => 0;

describe("game", () => {
  it("starts with an empty board, score 0, a supply, and not over", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    expect(state.grid.flat().every((c) => c === EMPTY)).toBe(true);
    expect(state.score).toBe(0);
    expect(state.over).toBe(false);
    expect(state.supply.current).toBe(2);
  });

  it("drops the current tile into the chosen column", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    const { state: next, event } = dropInColumn(state, 0);
    expect(event).not.toBeNull();
    // 2 を落として隣接同値が無いので、最下段 col0 に 2 が残る
    expect(next.grid[DEFAULT_CONFIG.rows - 1][0]).toBe(2);
  });

  it("merges when the dropped tile completes a same-value group and adds score", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    // col0 の最下に 2 を置いておき、もう一つ 2 を落とすと 4 に合体
    state.grid[DEFAULT_CONFIG.rows - 1][0] = 2;
    const { state: next, event } = dropInColumn(state, 0);
    expect(next.grid[DEFAULT_CONFIG.rows - 1][0]).toBe(4);
    expect(next.score).toBeGreaterThan(0);
    expect(event!.gained).toBeGreaterThan(0);
  });

  it("returns null for a drop into a full column (no-op)", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    for (let r = 0; r < DEFAULT_CONFIG.rows; r++) state.grid[r][0] = 8; // col0 を満杯に
    const { event } = dropInColumn(state, 0);
    expect(event).toBeNull();
  });

  it("ends the game when the board becomes full", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    const R = DEFAULT_CONFIG.rows;
    const C = DEFAULT_CONFIG.cols;
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        // 市松状に 8 と 16 を置いて隣接合体を防ぐ
        state.grid[r][c] = (r + c) % 2 === 0 ? 8 : 16;
      }
    }
    state.grid[0][0] = EMPTY; // 1マスだけ空ける
    const { state: next, event } = dropInColumn(state, 0); // ここに current(2) が落ちる
    expect(event).not.toBeNull();
    expect(next.over).toBe(true);
  });

  it("hold stores the current tile and does not end the game", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    const before = state.supply.current;
    const { state: next } = hold(state);
    expect(next.supply.hold).toBe(before);
    expect(next.over).toBe(false);
  });
});
