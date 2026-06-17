import { GameConfig } from "../config";
import { Grid, createFullGrid, EMPTY } from "./board";
import { findCluster, Coord } from "./clusters";
import { applyGravity } from "./gravity";
import { refill } from "./refill";
import { clusterScore } from "./score";
import {
  FeverState,
  createFever,
  addFever,
  tickFever,
  feverActive,
} from "./fever";

export interface GameState {
  grid: Grid;
  score: number;
  fever: FeverState;
  timeLeftMs: number;
  over: boolean;
  config: GameConfig;
  rng: () => number;
}

export interface ClearEvent {
  cells: Coord[];
  gained: number;
  feverTriggered: boolean;
}

export function createGame(cfg: GameConfig, rng: () => number): GameState {
  return {
    grid: createFullGrid(cfg.rows, cfg.cols, cfg.colors, rng),
    score: 0,
    fever: createFever(),
    timeLeftMs: cfg.gameDurationMs,
    over: false,
    config: cfg,
    rng,
  };
}

/**
 * 指定セルの同色クラスタを消し、得点・フィーバー・重力・補充を適用する。
 * 消去後は上から新しいキャンディが補充され、盤面は常に満タンに保たれる。
 * 注意: `state` をその場で書き換える（破壊的更新）。返す `state` は同じオブジェクト。
 * 「変更前/変更後」を比較したい場合は呼び出し側で事前に状態を複製すること。
 */
export function tapCell(
  state: GameState,
  row: number,
  col: number
): { state: GameState; event: ClearEvent | null } {
  if (state.over) return { state, event: null };
  const cluster = findCluster(state.grid, row, col);
  if (cluster.length < state.config.minCluster) {
    return { state, event: null };
  }

  for (const [r, c] of cluster) {
    state.grid[r][c] = EMPTY;
  }
  applyGravity(state.grid);
  refill(state.grid, state.config.colors, state.rng);

  const base = clusterScore(cluster.length, state.config);
  const multiplier = feverActive(state.fever) ? state.config.feverMultiplier : 1;
  const gained = base * multiplier;
  state.score += gained;

  const { state: fever, triggered } = addFever(
    state.fever,
    cluster.length,
    state.config
  );
  state.fever = fever;

  return {
    state,
    event: { cells: cluster, gained, feverTriggered: triggered },
  };
}

/**
 * 経過時間を進め、フィーバー減衰と制限時間を減らし、時間切れでゲームオーバーにする。
 * 注意: `state` をその場で書き換える（破壊的更新）。返す `state` は同じオブジェクト。
 */
export function tick(
  state: GameState,
  dtMs: number
): { state: GameState; over: boolean } {
  if (state.over) return { state, over: true };

  state.fever = tickFever(state.fever, dtMs, state.config);
  state.timeLeftMs -= dtMs;
  if (state.timeLeftMs <= 0) {
    state.timeLeftMs = 0;
    state.over = true;
  }
  return { state, over: state.over };
}
