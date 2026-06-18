import { describe, it, expect } from "vitest";
import { DEFAULT_CONFIG, tileColor } from "../src/config";

describe("config", () => {
  it("has a sane board and preview size", () => {
    expect(DEFAULT_CONFIG.cols).toBeGreaterThan(0);
    expect(DEFAULT_CONFIG.rows).toBeGreaterThan(0);
    expect(DEFAULT_CONFIG.previewCount).toBeGreaterThan(0);
  });

  it("spawn values are all real tile values (>= 2)", () => {
    expect(DEFAULT_CONFIG.spawnValues.length).toBeGreaterThan(0);
    expect(DEFAULT_CONFIG.spawnValues.every((v) => v >= 2)).toBe(true);
  });

  it("tileColor returns a color string and is stable per value", () => {
    expect(typeof tileColor(2)).toBe("string");
    expect(tileColor(4)).toBe(tileColor(4));
    expect(tileColor(2)).not.toBe(tileColor(4));
  });
});
