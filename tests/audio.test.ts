import { describe, it, expect } from "vitest";
import { mergeFrequency } from "../src/audio";

describe("mergeFrequency", () => {
  it("rises with each cascade wave", () => {
    expect(mergeFrequency(1)).toBeGreaterThan(mergeFrequency(0));
    expect(mergeFrequency(2)).toBeGreaterThan(mergeFrequency(1));
  });

  it("stays within an audible range", () => {
    for (let w = 0; w < 12; w++) {
      const f = mergeFrequency(w);
      expect(f).toBeGreaterThan(100);
      expect(f).toBeLessThan(4000);
    }
  });
});
