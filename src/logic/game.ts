import { GameConfig } from "../config";
import { Grid, createInitialGrid, EMPTY } from "./board";
import { findCluster, Coord } from "./clusters";
import { applyGravity } from "./gravity";
import { wouldOverflow, riseOneRow } from "./rising";
import { clusterScore } from "./score";
import {
  FeverState,
  createFever,
  addFever,
  tickFever,
  feverActive,
} from "./fever";
import { currentColors, currentRiseInterval } from "./difficulty";

export interface GameState {
  grid: Grid;
  score: number;
  fever: FeverState;
  riseCount: number;
  timeSinceRiseMs: number;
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
    grid: createInitialGrid(
      cfg.rows,
      cfg.cols,
      cfg.initialFilledRows,
      cfg.startColors,
      rng
    ),
    score: 0,
    fever: createFever(),
    riseCount: 0,
    timeSinceRiseMs: 0,
    over: false,
    config: cfg,
    rng,
  };
}

/**
 * 指定セルの同色クラスタを消し、得点・フィーバー・重力を適用する。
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
 * 経過時間を進め、フィーバー減衰・せり上がり・ゲームオーバー判定を行う。
 * 注意: `state` をその場で書き換える（破壊的更新）。返す `state` は同じオブジェクト。
 */
export function tick(
  state: GameState,
  dtMs: number
): { state: GameState; risen: boolean; over: boolean } {
  if (state.over) return { state, risen: false, over: true };

  state.fever = tickFever(state.fever, dtMs, state.config);
  state.timeSinceRiseMs += dtMs;

  const interval = currentRiseInterval(state.riseCount, state.config);
  let risen = false;
  if (state.timeSinceRiseMs >= interval) {
    state.timeSinceRiseMs -= interval; // 端数を次回に繰り越す

    if (wouldOverflow(state.grid)) {
      state.over = true;
      return { state, risen: false, over: true };
    }
    const colors = currentColors(state.riseCount, state.config);
    riseOneRow(state.grid, colors, state.rng);
    state.riseCount += 1;
    risen = true;
  }
  return { state, risen, over: state.over };
}
