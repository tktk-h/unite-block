import { GameConfig } from "../config";
import { Grid, createFullGrid, isBoardEmpty, EMPTY } from "./board";
import { findCluster, hasMoves, Coord } from "./clusters";
import { applyGravity } from "./gravity";
import { collapseColumns } from "./collapse";
import { clusterScore } from "./score";

export interface GameState {
  grid: Grid;
  score: number;
  combo: number; // 累積コンボ（消したセル数の合計）。倍率の素
  over: boolean;
  cleared: boolean; // 盤面を全消しして終わったか
  config: GameConfig;
  rng: () => number;
}

export interface ClearEvent {
  cells: Coord[];
  gained: number;
  multiplier: number;
  combo: number;
  fullClear: boolean;
}

// 現在のスコア倍率（1 + 累積コンボ × comboFactor）。
export function currentMultiplier(state: GameState): number {
  return 1 + state.combo * state.config.comboFactor;
}

export function createGame(cfg: GameConfig, rng: () => number): GameState {
  const grid = createFullGrid(cfg.rows, cfg.cols, cfg.colors, rng);
  return {
    grid,
    score: 0,
    combo: 0,
    over: !hasMoves(grid, cfg.minCluster),
    cleared: false,
    config: cfg,
    rng,
  };
}

/**
 * 指定セルの同色クラスタを消し、得点（指数 × コンボ倍率）を加える。
 * 消去後は重力で下に詰め、空いた列を左に詰める（補充はしない）。
 * 消せる塊が無くなったら終了。全消しならボーナス。
 * 注意: `state` をその場で書き換える（破壊的更新）。返す `state` は同じオブジェクト。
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
  collapseColumns(state.grid);

  // コンボを伸ばしてから倍率を反映（消し続けるほどスコアが伸びる）
  state.combo += cluster.length;
  const multiplier = currentMultiplier(state);
  const gained = Math.round(clusterScore(cluster.length, state.config) * multiplier);
  state.score += gained;

  const fullClear = isBoardEmpty(state.grid);
  if (fullClear) {
    state.score += state.config.fullClearBonus;
    state.cleared = true;
    state.over = true;
  } else if (!hasMoves(state.grid, state.config.minCluster)) {
    state.over = true;
  }

  return {
    state,
    event: {
      cells: cluster,
      gained,
      multiplier,
      combo: state.combo,
      fullClear,
    },
  };
}
