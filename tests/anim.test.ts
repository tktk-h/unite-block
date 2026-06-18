import { describe, it, expect } from "vitest";
import { approach } from "../src/anim";

describe("approach", () => {
  it("moves current toward target proportionally to dt and speed", () => {
    // 速度8/秒、dt=1秒で残差の (8*1)→クランプで target 到達
    expect(approach(0, 100, 1000, 8)).toBe(100);
  });

  it("moves partway for a small dt and never overshoots", () => {
    const v = approach(0, 100, 100, 8); // 0.1秒 * 8 = 0.8 の割合
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThanOrEqual(100);
  });

  it("returns target exactly when already close", () => {
    expect(approach(99.999, 100, 16, 8)).toBe(100);
  });
});
