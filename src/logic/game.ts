import { GameConfig } from "../config";
import { Grid, createEmptyGrid, lowestEmptyRow, isBoardFull } from "./board";
import { resolveMerges } from "./merge";
import { Supply, createSupply, advance, swapHold } from "./queue";

export interface GameState {
  grid: Grid;
  score: number;
  supply: Supply;
  maxTile: number;
  over: boolean;
  config: GameConfig;
  rng: () => number;
}

export interface DropEvent {
  column: number;
  landedRow: number;
  gained: number;
  merges: { value: number; row: number; col: number; wave: number }[];
  newMaxTile: boolean;
}

export function createGame(cfg: GameConfig, rng: () => number): GameState {
  return {
    grid: createEmptyGrid(cfg.rows, cfg.cols),
    score: 0,
    supply: createSupply(cfg, rng),
    maxTile: 0,
    over: false,
    config: cfg,
    rng,
  };
}

/**
 * 現在タイルを列 col に落とし、合体＆カスケードを解決する。
 * 列が満杯なら何もせず event=null（UIは無視＝別の列を選ぶ）。
 * 注意: `state` を破壊的更新する。返す `state` は同じオブジェクト。
 */
export function dropInColumn(
  state: GameState,
  col: number
): { state: GameState; event: DropEvent | null } {
  if (state.over) return { state, event: null };
  const row = lowestEmptyRow(state.grid, col);
  if (row < 0) return { state, event: null };

  state.grid[row][col] = state.supply.current;
  // 落としたセルに寄せて合体する（横並びは落とした列側に残る）
  const result = resolveMerges(state.grid, state.config, [row, col]);
  state.score += result.gained;

  const newMaxTile = result.maxTile > state.maxTile;
  if (newMaxTile) state.maxTile = result.maxTile;

  state.supply = advance(state.supply, state.config, state.rng);
  state.over = isBoardFull(state.grid);

  return {
    state,
    event: {
      column: col,
      landedRow: row,
      gained: result.gained,
      merges: result.merges,
      newMaxTile,
    },
  };
}

/**
 * 現在タイルをストック枠と入れ替える。盤面は変えない。
 * 注意: `state` を破壊的更新する。
 */
export function hold(state: GameState): { state: GameState } {
  if (state.over) return { state };
  state.supply = swapHold(state.supply, state.config, state.rng);
  return { state };
}
