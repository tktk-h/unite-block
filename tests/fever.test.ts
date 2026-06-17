import { describe, it, expect } from "vitest";
import { createFever, addFever, tickFever, feverActive } from "../src/logic/fever";
import { DEFAULT_CONFIG } from "../src/config";

const cfg = {
  ...DEFAULT_CONFIG,
  feverPerClear: 10,
  feverMax: 30,
  feverDurationMs: 5000,
  feverDrainPerSec: 5,
};

describe("fever", () => {
  it("builds the gauge as cells are cleared", () => {
    const { state, triggered } = addFever(createFever(), 2, cfg); // 2*10=20 < 30
    expect(state.gauge).toBe(20);
    expect(triggered).toBe(false);
    expect(feverActive(state)).toBe(false);
  });

  it("triggers fever when the gauge fills, resetting gauge and starting timer", () => {
    const { state, triggered } = addFever(createFever(), 3, cfg); // 3*10=30 >= 30
    expect(triggered).toBe(true);
    expect(state.gauge).toBe(0);
    expect(feverActive(state)).toBe(true);
  });

  it("counts down active time and ends when it reaches zero", () => {
    let s = addFever(createFever(), 3, cfg).state; // active 5000ms
    s = tickFever(s, 3000, cfg);
    expect(feverActive(s)).toBe(true);
    s = tickFever(s, 3000, cfg);
    expect(feverActive(s)).toBe(false);
  });

  it("drains the gauge over time when idle", () => {
    const { state } = addFever(createFever(), 2, cfg); // gauge 20
    const drained = tickFever(state, 1000, cfg); // -5
    expect(drained.gauge).toBe(15);
  });
});
