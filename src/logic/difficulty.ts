import { GameConfig } from "../config";

export function currentColors(riseCount: number, cfg: GameConfig): number {
  const extra = Math.floor(riseCount / cfg.colorIncreaseEvery);
  return Math.min(cfg.maxColors, cfg.startColors + extra);
}

export function currentRiseInterval(riseCount: number, cfg: GameConfig): number {
  const interval = cfg.riseIntervalMs - riseCount * cfg.riseAccelPerRise;
  return Math.max(cfg.minRiseIntervalMs, interval);
}
