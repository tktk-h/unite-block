export interface GameConfig {
  cols: number;
  rows: number;
  initialFilledRows: number;
  minCluster: number;

  startColors: number;
  maxColors: number;
  colorIncreaseEvery: number; // この回数せり上がるごとに色数 +1

  riseIntervalMs: number;
  minRiseIntervalMs: number;
  riseAccelPerRise: number; // せり上がる度に間隔をこのms短縮

  scoreBase: number;
  scoreExponent: number;

  feverPerClear: number;     // 1ブロック消す毎にゲージ加算
  feverMax: number;
  feverDrainPerSec: number;  // 非フィーバー時のゲージ自然減衰
  feverDurationMs: number;
  feverMultiplier: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  cols: 7,
  rows: 12,
  initialFilledRows: 5,
  minCluster: 2,

  startColors: 4,
  maxColors: 5,
  colorIncreaseEvery: 8,

  riseIntervalMs: 6000,
  minRiseIntervalMs: 2500,
  riseAccelPerRise: 150,

  scoreBase: 10,
  scoreExponent: 1.6,

  feverPerClear: 6,
  feverMax: 100,
  feverDrainPerSec: 8,
  feverDurationMs: 6000,
  feverMultiplier: 2,
};

// キャンディ系パレット（色番号 0..n-1 に対応）
export const PALETTE: string[] = [
  "#ff7a8a", // pink
  "#ffd24c", // yellow
  "#7ed3ff", // blue
  "#a4e86b", // green
  "#c79bff", // purple
];
