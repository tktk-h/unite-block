import { describe, it, expect } from "vitest";
import { EffectSystem } from "../src/effects";

describe("EffectSystem", () => {
  it("spawns popups and particles from merge events and expires them over time", () => {
    const fx = new EffectSystem();
    fx.spawnMerge({ value: 8, x: 10, y: 10, wave: 0 });
    expect(fx.count()).toBeGreaterThan(0);
    // 寿命を超えて更新するとすべて消える
    for (let i = 0; i < 200; i++) fx.update(16);
    expect(fx.count()).toBe(0);
  });

  it("decays shake magnitude to zero", () => {
    const fx = new EffectSystem();
    fx.addShake(10);
    expect(fx.shakeOffset().mag).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) fx.update(16);
    expect(fx.shakeOffset().mag).toBe(0);
  });

  it("decays flash and zoom back to zero", () => {
    const fx = new EffectSystem();
    fx.spawnFlash(0.5);
    fx.addZoom(0.1);
    expect(fx.flashValue()).toBeGreaterThan(0);
    expect(fx.zoomScale()).toBeGreaterThan(1);
    for (let i = 0; i < 200; i++) fx.update(16);
    expect(fx.flashValue()).toBe(0);
    expect(fx.zoomScale()).toBe(1);
  });
});
