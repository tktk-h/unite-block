export interface GameConfig {
  cols: number;
  rows: number;
  minCluster: number;
  colors: number; // 使用する色数

  scoreBase: number;
  scoreExponent: number;

  comboFactor: number;   // 倍率 = 1 + 累積コンボ × comboFactor
  fullClearBonus: number; // 盤面を全消ししたときのボーナス
}

export const DEFAULT_CONFIG: GameConfig = {
  cols: 8,
  rows: 11,
  minCluster: 2,
  colors: 4,

  scoreBase: 10,
  scoreExponent: 1.6,

  comboFactor: 0.05,
  fullClearBonus: 2000,
};

// キャンディ系パレット（色番号 0..n-1 に対応）
export const PALETTE: string[] = [
  "#ff7a8a", // pink
  "#ffd24c", // yellow
  "#7ed3ff", // blue
  "#a4e86b", // green
  "#c79bff", // purple
];
