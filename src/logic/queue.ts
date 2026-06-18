import { GameConfig } from "../config";

export interface Supply {
  current: number;
  queue: number[];
  hold: number | null;
}

export function pickValue(spawnValues: number[], rng: () => number): number {
  const i = Math.min(spawnValues.length - 1, Math.floor(rng() * spawnValues.length));
  return spawnValues[i];
}

export function createSupply(cfg: GameConfig, rng: () => number): Supply {
  const current = pickValue(cfg.spawnValues, rng);
  const queue = Array.from({ length: cfg.previewCount }, () =>
    pickValue(cfg.spawnValues, rng)
  );
  return { current, queue, hold: null };
}

// 1手消費: 先頭を current に昇格し、末尾に新タイルを補充。
export function advance(supply: Supply, cfg: GameConfig, rng: () => number): Supply {
  const current = supply.queue[0];
  const queue = supply.queue.slice(1).concat(pickValue(cfg.spawnValues, rng));
  return { current, queue, hold: supply.hold };
}

// ストック操作: hold が空なら現在タイルを退避してキューを進める。
// hold に値があれば現在タイルと交換（キューは据え置き）。
export function swapHold(supply: Supply, cfg: GameConfig, rng: () => number): Supply {
  if (supply.hold === null) {
    const current = supply.queue[0];
    const queue = supply.queue.slice(1).concat(pickValue(cfg.spawnValues, rng));
    return { current, queue, hold: supply.current };
  }
  return { current: supply.hold, queue: supply.queue, hold: supply.current };
}
