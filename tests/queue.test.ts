import { describe, it, expect } from "vitest";
import { pickValue, createSupply, advance, swapHold } from "../src/logic/queue";
import { DEFAULT_CONFIG } from "../src/config";

const cfg = { ...DEFAULT_CONFIG, previewCount: 3, spawnValues: [2, 4] };

// 決定的 rng（0 を返し続ける → 常に spawnValues[0] = 2）
const rng0 = () => 0;

describe("queue", () => {
  it("pickValue picks from the pool by rng", () => {
    expect(pickValue([2, 4, 8], () => 0)).toBe(2);
    expect(pickValue([2, 4, 8], () => 0.99)).toBe(8);
  });

  it("createSupply fills current and a preview queue of previewCount", () => {
    const s = createSupply(cfg, rng0);
    expect(s.current).toBe(2);
    expect(s.queue.length).toBe(3);
    expect(s.hold).toBe(null);
  });

  it("advance promotes the queue head to current and refills the tail", () => {
    const s = createSupply(cfg, rng0);
    const next = advance(s, cfg, rng0);
    expect(next.current).toBe(s.queue[0]);
    expect(next.queue.length).toBe(3);
  });

  it("swapHold stores current the first time, then swaps", () => {
    const s = createSupply(cfg, rng0); // current=2, hold=null
    const held = swapHold(s, cfg, rng0); // hold=2, current=queue head
    expect(held.hold).toBe(2);
    expect(held.current).toBe(s.queue[0]);

    // hold に値があるときは現在タイルと交換
    const s2 = { current: 4, queue: [2, 2, 2], hold: 8 };
    const swapped = swapHold(s2, cfg, rng0);
    expect(swapped.current).toBe(8);
    expect(swapped.hold).toBe(4);
    expect(swapped.queue).toEqual([2, 2, 2]); // 交換時はキュー据え置き
  });
});
