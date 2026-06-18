export interface GameConfig {
  cols: number;
  rows: number;
  previewCount: number;   // 先読みキューの長さ（現在タイルとは別）
  spawnValues: number[];  // 供給プール（重み付き＝重複で表現）
  comboStep: number;      // カスケード1段ごとに倍率へ加算
}

export const DEFAULT_CONFIG: GameConfig = {
  cols: 5,
  rows: 6,
  previewCount: 3,
  spawnValues: [2, 2, 2, 4],
  comboStep: 0.5,
};

// 数字ごとの色（段階＝log2(value)）。キャンディ系パレットを循環させる。
const PALETTE: string[] = [
  "#ff7a8a", // 2
  "#ffd24c", // 4
  "#7ed3ff", // 8
  "#a4e86b", // 16
  "#c79bff", // 32
  "#ff9f4c", // 64
  "#4cd6c0", // 128
  "#f25c9c", // 256+
];

export function tileColor(value: number): string {
  const tier = Math.max(0, Math.round(Math.log2(value)) - 1);
  return PALETTE[tier % PALETTE.length];
}
