import { describe, it, expect } from "vitest";
import { DEFAULT_CONFIG, PALETTE } from "../src/config";

describe("config", () => {
  it("has a sane default board size", () => {
    expect(DEFAULT_CONFIG.cols).toBeGreaterThan(0);
    expect(DEFAULT_CONFIG.rows).toBeGreaterThan(0);
  });

  it("provides at least `colors` palette entries", () => {
    expect(PALETTE.length).toBeGreaterThanOrEqual(DEFAULT_CONFIG.colors);
  });

  it("uses an exponent above 1 so bigger clears pay off non-linearly", () => {
    expect(DEFAULT_CONFIG.scoreExponent).toBeGreaterThan(1);
  });

  it("has a positive combo factor and full-clear bonus", () => {
    expect(DEFAULT_CONFIG.comboFactor).toBeGreaterThan(0);
    expect(DEFAULT_CONFIG.fullClearBonus).toBeGreaterThan(0);
  });
});
