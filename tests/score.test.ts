import { describe, it, expect } from "vitest";
import { clusterScore } from "../src/logic/score";
import { DEFAULT_CONFIG } from "../src/config";

describe("clusterScore", () => {
  it("is base * size^exponent rounded", () => {
    const cfg = { ...DEFAULT_CONFIG, scoreBase: 10, scoreExponent: 2 };
    expect(clusterScore(3, cfg)).toBe(90); // 10 * 3^2
  });

  it("rewards bigger clears super-linearly", () => {
    const cfg = DEFAULT_CONFIG;
    const four = clusterScore(4, cfg);
    const two = clusterScore(2, cfg);
    // 倍のサイズで2倍より多く得点（指数効果）
    expect(four).toBeGreaterThan(two * 2);
  });
});
