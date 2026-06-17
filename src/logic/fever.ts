import { GameConfig } from "../config";

export interface FeverState {
  gauge: number; // 0..feverMax
  activeMs: number; // 残りフィーバー時間（ms）
}

export function createFever(): FeverState {
  return { gauge: 0, activeMs: 0 };
}

export function feverActive(state: FeverState): boolean {
  return state.activeMs > 0;
}

export function addFever(
  state: FeverState,
  clusterSize: number,
  cfg: GameConfig
): { state: FeverState; triggered: boolean } {
  if (state.activeMs > 0) {
    return { state, triggered: false }; // フィーバー中はゲージを溜めない
  }
  const gauge = state.gauge + clusterSize * cfg.feverPerClear;
  if (gauge >= cfg.feverMax) {
    return {
      state: { gauge: 0, activeMs: cfg.feverDurationMs },
      triggered: true,
    };
  }
  return { state: { gauge, activeMs: 0 }, triggered: false };
}

export function tickFever(
  state: FeverState,
  dtMs: number,
  cfg: GameConfig
): FeverState {
  if (state.activeMs > 0) {
    return { gauge: 0, activeMs: Math.max(0, state.activeMs - dtMs) };
  }
  const gauge = Math.max(0, state.gauge - (cfg.feverDrainPerSec * dtMs) / 1000);
  return { gauge, activeMs: 0 };
}
