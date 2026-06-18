import { describe, it, expect } from "vitest";
import { findAllGroups, resolveMerges } from "../src/logic/merge";
import { EMPTY, Grid } from "../src/logic/board";
import { DEFAULT_CONFIG } from "../src/config";

const cfg = { ...DEFAULT_CONFIG, comboStep: 0.5 };

describe("findAllGroups", () => {
  it("returns connected same-value groups of size >= 2", () => {
    const g: Grid = [
      [2, 2, 4],
      [8, EMPTY, 4],
    ];
    const groups = findAllGroups(g, 2);
    // {(0,0),(0,1)} の2塊 と {(0,2),(1,2)} の4塊
    expect(groups.length).toBe(2);
    const sizes = groups.map((gr) => gr.length).sort();
    expect(sizes).toEqual([2, 2]);
  });

  it("ignores singletons", () => {
    const g: Grid = [
      [2, 4],
      [8, 16],
    ];
    expect(findAllGroups(g, 2)).toEqual([]);
  });
});

describe("resolveMerges", () => {
  it("merges a same-value group into one doubled tile at the lowest cell", () => {
    const g: Grid = [
      [EMPTY],
      [2],
      [2],
    ];
    const result = resolveMerges(g, cfg);
    expect(g).toEqual([[EMPTY], [EMPTY], [4]]);
    expect(result.gained).toBe(4); // 4 × 倍率1
    expect(result.maxTile).toBe(4);
  });

  it("merges a connected group of 3 into value × 2^(n-1)", () => {
    const g: Grid = [[2, 2, 2]]; // 横に3つの 2
    const result = resolveMerges(g, cfg);
    // 2 * 2^(3-1) = 8、preferred 無しなので最左に残る
    expect(g).toEqual([[8, EMPTY, EMPTY]]);
    expect(result.gained).toBe(8);
    // 合体イベントに巻き込まれた3セルが入っている
    expect(result.merges[0].cells.length).toBe(3);
  });

  it("cascades and increases the multiplier each wave", () => {
    const g: Grid = [
      [4],
      [2],
      [2],
    ];
    // wave0: 2+2 -> 4 (gained 4×1) -> 重力で [4,4] -> wave1: 4+4 -> 8 (gained 8×1.5=12)
    const result = resolveMerges(g, cfg);
    expect(g).toEqual([[EMPTY], [EMPTY], [8]]);
    expect(result.gained).toBe(16);
    expect(result.maxTile).toBe(8);
  });

  it("without a preferred cell, a horizontal pair merges into the leftmost cell", () => {
    const g: Grid = [[2, 2]];
    resolveMerges(g, cfg);
    expect(g).toEqual([[4, EMPTY]]);
  });

  it("with a preferred (dropped) cell, a horizontal pair merges there", () => {
    const g: Grid = [[2, 2]];
    resolveMerges(g, cfg, [0, 1]); // 右側(col1)に落とした
    expect(g).toEqual([[EMPTY, 4]]); // 落とした列に合体タイルが残る
  });

  it("records a board snapshot after each cascade wave when asked", () => {
    const g: Grid = [
      [4],
      [2],
      [2],
    ];
    const snaps: Grid[] = [];
    resolveMerges(g, cfg, null, snaps);
    // wave0 後と wave1 後の2スナップショット
    expect(snaps.length).toBe(2);
    // wave0: 下の 2+2→4、上の 4 が落下 → 4 が2つ
    expect(snaps[0]).toEqual([[EMPTY], [4], [4]]);
    // wave1: 4+4→8
    expect(snaps[1]).toEqual([[EMPTY], [EMPTY], [8]]);
    expect(snaps[0]).not.toBe(g);
  });

  it("tags each merge event with its cascade wave", () => {
    const g: Grid = [
      [4],
      [2],
      [2],
    ];
    const result = resolveMerges(g, cfg);
    // wave0 で 2+2→4、wave1 で 4+4→8
    const waves = result.merges.map((m) => m.wave).sort();
    expect(waves).toEqual([0, 1]);
  });

  it("in a cascade, the result lands on the newly-created tile, not the old one", () => {
    // [4, 2, 2] の col1 に落とした想定（preferred=[0,1]）
    // wave0: 2+2→4 が col1（新規, 既存4=col0 の右）に出来る
    // wave1: 新規4(col1) と 既存4(col0) が合体 → 新規側 col1 に 8
    const g: Grid = [[4, 2, 2]];
    resolveMerges(g, cfg, [0, 1]);
    expect(g).toEqual([[EMPTY, 8, EMPTY]]);
  });

  it("returns gained 0 and no change when there is nothing to merge", () => {
    const g: Grid = [
      [2, 4],
      [8, 16],
    ];
    const result = resolveMerges(g, cfg);
    expect(result.gained).toBe(0);
    expect(g).toEqual([
      [2, 4],
      [8, 16],
    ]);
  });
});
