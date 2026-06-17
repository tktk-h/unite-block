import { describe, it, expect, beforeEach, vi } from "vitest";
import { loadBest, saveBest } from "../src/storage";

// localStorage のメモリ実装
beforeEach(() => {
  const store: Record<string, string> = {};
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
  });
});

describe("storage", () => {
  it("returns 0 when no best score is stored", () => {
    expect(loadBest()).toBe(0);
  });

  it("persists and loads the best score", () => {
    saveBest(1234);
    expect(loadBest()).toBe(1234);
  });
});
