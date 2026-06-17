import { describe, it, expect } from "vitest";
import { DEFAULT_CONFIG, PALETTE } from "../src/config";

describe("config", () => {
  it("has a sane default board size", () => {
    expect(DEFAULT_CONFIG.cols).toBeGreaterThan(0);
    expect(DEFAULT_CONFIG.rows).toBeGreaterThan(DEFAULT_CONFIG.initialFilledRows);
  });

  it("provides at least maxColors palette entries", () => {
    expect(PALETTE.length).toBeGreaterThanOrEqual(DEFAULT_CONFIG.maxColors);
  });

  it("uses an exponent above 1 so bigger clears pay off non-linearly", () => {
    expect(DEFAULT_CONFIG.scoreExponent).toBeGreaterThan(1);
  });
});
