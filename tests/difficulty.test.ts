import { describe, it, expect } from "vitest";
import { currentColors, currentRiseInterval } from "../src/logic/difficulty";

const cfg = {
  startColors: 4,
  maxColors: 5,
  colorIncreaseEvery: 8,
  riseIntervalMs: 6000,
  minRiseIntervalMs: 2500,
  riseAccelPerRise: 150,
} as any;

describe("difficulty", () => {
  it("starts at startColors and increases over rises, capped at maxColors", () => {
    expect(currentColors(0, cfg)).toBe(4);
    expect(currentColors(8, cfg)).toBe(5);
    expect(currentColors(100, cfg)).toBe(5); // capped
  });

  it("shortens the rise interval over time, never below the minimum", () => {
    expect(currentRiseInterval(0, cfg)).toBe(6000);
    expect(currentRiseInterval(10, cfg)).toBe(4500); // 6000 - 10*150
    expect(currentRiseInterval(1000, cfg)).toBe(2500); // floored
  });
});
