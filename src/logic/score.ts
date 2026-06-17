import { GameConfig } from "../config";

export function clusterScore(size: number, cfg: GameConfig): number {
  return Math.round(cfg.scoreBase * Math.pow(size, cfg.scoreExponent));
}
