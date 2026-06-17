export interface GameConfig {
  cols: number;
  rows: number;
  minCluster: number;
  colors: number; // 使用する色数（盤面は常に満タン）

  scoreBase: number;
  scoreExponent: number;

  feverPerClear: number;     // 1ブロック消す毎にゲージ加算
  feverMax: number;
  feverDrainPerSec: number;  // 非フィーバー時のゲージ自然減衰
  feverDurationMs: number;
  feverMultiplier: number;

  gameDurationMs: number;    // 1プレイの制限時間
}

export const DEFAULT_CONFIG: GameConfig = {
  cols: 7,
  rows: 10,
  minCluster: 2,
  colors: 5,

  scoreBase: 10,
  scoreExponent: 1.6,

  feverPerClear: 6,
  feverMax: 100,
  feverDrainPerSec: 8,
  feverDurationMs: 6000,
  feverMultiplier: 2,

  gameDurationMs: 90000,
};

// キャンディ系パレット（色番号 0..n-1 に対応）
export const PALETTE: string[] = [
  "#ff7a8a", // pink
  "#ffd24c", // yellow
  "#7ed3ff", // blue
  "#a4e86b", // green
  "#c79bff", // purple
];
