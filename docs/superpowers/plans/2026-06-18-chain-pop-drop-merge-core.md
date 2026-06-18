# Chain Pop — Drop & Merge Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 既存プロジェクトを「ドロップ＆マージ数字パズル」に作り替え、ブラウザで遊べるコア（列ドロップ・連結合体＆カスケード・先読みキュー＋ストック・スコア・ベスト保存）を、純粋ロジックはテスト駆動で実装する。

**Architecture:** ロジック（純粋関数・単体テスト可能）と描画/入力/画面遷移（ブラウザ依存）を分離。盤面は `grid[row][col]`（row 0 = 上端）でタイル値（2,4,8,…）を保持し、空は EMPTY(-1)。1手は「ある列に現在タイルを落とす → 着地 → 連結同値塊を×2合体 → 重力 → カスケード」で解決する。

**Tech Stack:** TypeScript + Vite + Vitest + HTML5 Canvas（既存。フレームワーク無し）。

**既存コードの扱い:**
- **流用（変更なし）:** `src/logic/gravity.ts`(applyGravity), `src/logic/clusters.ts`(findCluster), `src/storage.ts`, `src/scenes.ts`, `src/logic/board.ts` の `Cell/EMPTY/Grid/createEmptyGrid/cloneGrid`。
- **作り直し:** `src/config.ts`, `src/logic/game.ts`, `src/render/renderer.ts`, `src/input.ts`, `src/main.ts`。
- **新規:** `src/logic/merge.ts`, `src/logic/queue.ts`。
- **削除（SameGame専用で不要）:** `src/logic/collapse.ts`(+test), `src/logic/score.ts`(+test)、`board.ts` の `createFullGrid/isBoardEmpty/randomColor`、`clusters.ts` の `hasMoves`、旧 `game.test.ts`。

> **重要（リワーク中のビルド状態）:** 本プランは既存の動作ビルドを置き換える。各タスクの**ユニットテスト（`npm test`）を緑に保つ**ことをゲートにする。`main.ts` は新ロジック完成まで一時的に型エラーになるが、vitest はテストファイルが import するモジュールのみ評価するため `npm test` には影響しない。アプリ全体の `npm run build`（tsc 型チェック込み）は最後の UI タスク（Task 8）で復旧・検証する。

---

## File Structure

- `src/config.ts` — 調整パラメータ＋数字→色（tileColor）
- `src/logic/board.ts` — グリッド基本＋ `lowestEmptyRow` / `isBoardFull`
- `src/logic/clusters.ts` — `findCluster`（流用、hasMoves 削除）
- `src/logic/gravity.ts` — `applyGravity`（流用・変更なし）
- `src/logic/merge.ts` — `findAllGroups` / `resolveMerges`（合体＆カスケード）
- `src/logic/queue.ts` — `pickValue` / `createSupply` / `advance` / `swapHold`（供給・先読み・ストック）
- `src/logic/game.ts` — `createGame` / `dropInColumn` / `hold`
- `src/storage.ts` — ベストスコア保存（流用）
- `src/render/renderer.ts` — 盤面＋トレイ（現在/先読み/ストック）＋HUD描画
- `src/input.ts` — タップ→列 or ストック操作
- `src/scenes.ts` — タイトル/プレイ/リザルト（流用）
- `src/main.ts` — 配線・ゲームループ
- `tests/*.test.ts` — 各ロジックのユニットテスト

---

### Task 1: 不要モジュール削除＋新しい config

**Files:**
- Delete: `src/logic/collapse.ts`, `tests/collapse.test.ts`, `src/logic/score.ts`, `tests/score.test.ts`, `tests/game.test.ts`
- Modify: `src/config.ts`（全置換）, `tests/config.test.ts`（全置換）

- [ ] **Step 1: 不要ファイルを削除**

Run:
```bash
git rm src/logic/collapse.ts tests/collapse.test.ts src/logic/score.ts tests/score.test.ts tests/game.test.ts
```
（`src/logic/game.ts` はまだ消さない＝Task 5 で全置換する。ただし旧 game は旧 score/collapse を import しているため、この時点で `npm run build` は失敗してよい。`npm test` は上で旧 game.test を消したので緑に保たれる。）

- [ ] **Step 2: 新しい `tests/config.test.ts` を書く（失敗するテスト）**

```ts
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
```

- [ ] **Step 3: テスト失敗を確認**

Run: `npx vitest run tests/config.test.ts`
Expected: FAIL（`tileColor` が無い等）。

- [ ] **Step 4: 新しい `src/config.ts` を書く**

```ts
export interface GameConfig {
  cols: number;
  rows: number;
  previewCount: number;   // 先読みキューの長さ（現在タイルとは別）
  spawnValues: number[];  // 供給プール（重み付き＝重複で表現）
  comboStep: number;      // カスケード1段ごとに倍率へ加算
}

export const DEFAULT_CONFIG: GameConfig = {
  cols: 5,
  rows: 7,
  previewCount: 3,
  spawnValues: [2, 2, 2, 4],
  comboStep: 0.5,
};

// 数字ごとの色（段階＝log2(value)）。キャンディ系パレットを循環させる。
const PALETTE: string[] = [
  "#ff7a8a", // 2
  "#ffd24c", // 4
  "#7ed3ff", // 8
  "#a4e86b", // 16
  "#c79bff", // 32
  "#ff9f4c", // 64
  "#4cd6c0", // 128
  "#f25c9c", // 256+
];

export function tileColor(value: number): string {
  const tier = Math.max(0, Math.round(Math.log2(value)) - 1);
  return PALETTE[tier % PALETTE.length];
}
```

- [ ] **Step 5: テスト成功を確認**

Run: `npx vitest run tests/config.test.ts`
Expected: PASS（3件）。

- [ ] **Step 6: 全ユニットテストが緑か確認**

Run: `npm test`
Expected: 残っている全スイート（board, clusters, gravity, storage, config）が PASS。`game/score/collapse` のテストは削除済みで存在しない。

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: remove SameGame logic, add drop-merge config"
```

---

### Task 2: 盤面ヘルパー（lowestEmptyRow / isBoardFull）＋不要関数の削除

**Files:**
- Modify: `src/logic/board.ts`, `tests/board.test.ts`
- Modify: `src/logic/clusters.ts`, `tests/clusters.test.ts`（hasMoves 削除）

- [ ] **Step 1: 新しい `tests/board.test.ts` を書く（失敗するテスト）**

```ts
import { describe, it, expect } from "vitest";
import {
  EMPTY,
  createEmptyGrid,
  cloneGrid,
  lowestEmptyRow,
  isBoardFull,
} from "../src/logic/board";
import { Grid } from "../src/logic/board";

describe("board", () => {
  it("creates an empty grid filled with EMPTY", () => {
    const g = createEmptyGrid(3, 2);
    expect(g.length).toBe(3);
    expect(g[0].length).toBe(2);
    expect(g.flat().every((c) => c === EMPTY)).toBe(true);
  });

  it("clones without sharing references", () => {
    const g = createEmptyGrid(2, 2);
    const c = cloneGrid(g);
    c[0][0] = 2;
    expect(g[0][0]).toBe(EMPTY);
  });

  it("lowestEmptyRow returns the lowest empty cell in a column, or -1 if full", () => {
    const g: Grid = [
      [EMPTY, EMPTY],
      [EMPTY, 2],
      [4, 8],
    ];
    expect(lowestEmptyRow(g, 0)).toBe(1); // col0: row2 埋, row1 空 → 1
    expect(lowestEmptyRow(g, 1)).toBe(0); // col1: row1,2 埋 → 0
    const full: Grid = [[2], [4]];
    expect(lowestEmptyRow(full, 0)).toBe(-1);
  });

  it("isBoardFull is true only when no EMPTY cell remains", () => {
    expect(isBoardFull([[2, 4], [8, 16]])).toBe(true);
    expect(isBoardFull([[2, EMPTY]])).toBe(false);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/board.test.ts`
Expected: FAIL（`lowestEmptyRow` 等が未定義）。

- [ ] **Step 3: `src/logic/board.ts` を更新**

`createFullGrid` / `isBoardEmpty` / `randomColor` を削除し、ヘルパーを追加した全文に置き換える:

```ts
export type Cell = number; // -1 = 空, 2/4/8/... = タイル値
export const EMPTY: Cell = -1;
export type Grid = Cell[][]; // grid[row][col], row 0 = 上端

export function createEmptyGrid(rows: number, cols: number): Grid {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => EMPTY)
  );
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

// 列 col の中で一番下の空きセルの行番号。満杯なら -1。
export function lowestEmptyRow(grid: Grid, col: number): number {
  for (let r = grid.length - 1; r >= 0; r--) {
    if (grid[r][col] === EMPTY) return r;
  }
  return -1;
}

export function isBoardFull(grid: Grid): boolean {
  return grid.every((row) => row.every((c) => c !== EMPTY));
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/board.test.ts`
Expected: PASS（4件）。

- [ ] **Step 5: `src/logic/clusters.ts` から `hasMoves` を削除**

`hasMoves` 関数（`findCluster` の後ろにあるブロック全体）を削除し、`findCluster` だけを残す。`findCluster` 本体は変更しない。

- [ ] **Step 6: `tests/clusters.test.ts` から hasMoves のテストを削除**

`describe("hasMoves", ...)` ブロック全体を削除し、import 行を `import { findCluster } from "../src/logic/clusters";` に戻す。`findCluster` のテストは残す。

- [ ] **Step 7: テスト成功を確認**

Run: `npx vitest run tests/clusters.test.ts`
Expected: PASS（findCluster の3件）。

- [ ] **Step 8: Commit**

```bash
git add src/logic/board.ts tests/board.test.ts src/logic/clusters.ts tests/clusters.test.ts
git commit -m "feat: add drop helpers (lowestEmptyRow, isBoardFull), trim board/clusters"
```

---

### Task 3: 合体＆カスケード（merge.ts）

**Files:**
- Create: `src/logic/merge.ts`
- Test: `tests/merge.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

```ts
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
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/merge.test.ts`
Expected: FAIL（モジュール無し）。

- [ ] **Step 3: `src/logic/merge.ts` を書く**

```ts
import { GameConfig } from "../config";
import { EMPTY, Grid } from "./board";
import { findCluster, Coord } from "./clusters";
import { applyGravity } from "./gravity";

// 盤面の同値連結塊（サイズ minSize 以上）をすべて返す。
export function findAllGroups(grid: Grid, minSize: number): Coord[][] {
  const rows = grid.length;
  const cols = grid[0].length;
  const seen = new Set<string>();
  const groups: Coord[][] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === EMPTY) continue;
      if (seen.has(`${r},${c}`)) continue;
      const cluster = findCluster(grid, r, c);
      for (const [cr, cc] of cluster) seen.add(`${cr},${cc}`);
      if (cluster.length >= minSize) groups.push(cluster);
    }
  }
  return groups;
}

export interface MergeResult {
  gained: number;
  merges: { value: number; row: number; col: number }[]; // 演出用イベント
  maxTile: number; // 解決後の盤面で最大のタイル値（0 = 空）
}

// 着地後の盤面を、塊が無くなるまで合体＆重力で解決する（破壊的更新）。
export function resolveMerges(grid: Grid, cfg: GameConfig): MergeResult {
  let gained = 0;
  const merges: { value: number; row: number; col: number }[] = [];
  let wave = 0;

  for (;;) {
    const groups = findAllGroups(grid, 2);
    if (groups.length === 0) break;

    const multiplier = 1 + wave * cfg.comboStep;
    for (const group of groups) {
      const value = grid[group[0][0]][group[0][1]];
      const newValue = value * 2;
      // 最下（row 最大、同率は col 最小）のセルに新タイルを残す
      let lowest: Coord = group[0];
      for (const cell of group) {
        if (cell[0] > lowest[0] || (cell[0] === lowest[0] && cell[1] < lowest[1])) {
          lowest = cell;
        }
      }
      for (const [r, c] of group) grid[r][c] = EMPTY;
      grid[lowest[0]][lowest[1]] = newValue;
      gained += newValue * multiplier;
      merges.push({ value: newValue, row: lowest[0], col: lowest[1] });
    }

    applyGravity(grid);
    wave++;
  }

  let maxTile = 0;
  for (const row of grid) for (const c of row) if (c > maxTile) maxTile = c;

  return { gained, merges, maxTile };
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/merge.test.ts`
Expected: PASS（5件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/merge.ts tests/merge.test.ts
git commit -m "feat: add merge resolution with cascading combo multiplier"
```

---

### Task 4: 供給・先読み・ストック（queue.ts）

**Files:**
- Create: `src/logic/queue.ts`
- Test: `tests/queue.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

```ts
import { describe, it, expect } from "vitest";
import { pickValue, createSupply, advance, swapHold } from "../src/logic/queue";
import { DEFAULT_CONFIG } from "../src/config";

const cfg = { ...DEFAULT_CONFIG, previewCount: 3, spawnValues: [2, 4] };

// 決定的 rng（0 を返し続ける → 常に spawnValues[0] = 2）
const rng0 = () => 0;

describe("queue", () => {
  it("pickValue picks from the pool by rng", () => {
    expect(pickValue([2, 4, 8], () => 0)).toBe(2);
    expect(pickValue([2, 4, 8], () => 0.99)).toBe(8);
  });

  it("createSupply fills current and a preview queue of previewCount", () => {
    const s = createSupply(cfg, rng0);
    expect(s.current).toBe(2);
    expect(s.queue.length).toBe(3);
    expect(s.hold).toBe(null);
  });

  it("advance promotes the queue head to current and refills the tail", () => {
    const s = createSupply(cfg, rng0);
    const next = advance(s, cfg, rng0);
    expect(next.current).toBe(s.queue[0]);
    expect(next.queue.length).toBe(3);
  });

  it("swapHold stores current the first time, then swaps", () => {
    const s = createSupply(cfg, rng0); // current=2, hold=null
    const held = swapHold(s, cfg, rng0); // hold=2, current=queue head
    expect(held.hold).toBe(2);
    expect(held.current).toBe(s.queue[0]);

    // hold に値があるときは現在タイルと交換
    const s2 = { current: 4, queue: [2, 2, 2], hold: 8 };
    const swapped = swapHold(s2, cfg, rng0);
    expect(swapped.current).toBe(8);
    expect(swapped.hold).toBe(4);
    expect(swapped.queue).toEqual([2, 2, 2]); // 交換時はキュー据え置き
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/queue.test.ts`
Expected: FAIL（モジュール無し）。

- [ ] **Step 3: `src/logic/queue.ts` を書く**

```ts
import { GameConfig } from "../config";

export interface Supply {
  current: number;
  queue: number[];
  hold: number | null;
}

export function pickValue(spawnValues: number[], rng: () => number): number {
  const i = Math.min(spawnValues.length - 1, Math.floor(rng() * spawnValues.length));
  return spawnValues[i];
}

export function createSupply(cfg: GameConfig, rng: () => number): Supply {
  const current = pickValue(cfg.spawnValues, rng);
  const queue = Array.from({ length: cfg.previewCount }, () =>
    pickValue(cfg.spawnValues, rng)
  );
  return { current, queue, hold: null };
}

// 1手消費: 先頭を current に昇格し、末尾に新タイルを補充。
export function advance(supply: Supply, cfg: GameConfig, rng: () => number): Supply {
  const current = supply.queue[0];
  const queue = supply.queue.slice(1).concat(pickValue(cfg.spawnValues, rng));
  return { current, queue, hold: supply.hold };
}

// ストック操作: hold が空なら現在タイルを退避してキューを進める。
// hold に値があれば現在タイルと交換（キューは据え置き）。
export function swapHold(supply: Supply, cfg: GameConfig, rng: () => number): Supply {
  if (supply.hold === null) {
    const current = supply.queue[0];
    const queue = supply.queue.slice(1).concat(pickValue(cfg.spawnValues, rng));
    return { current, queue, hold: supply.current };
  }
  return { current: supply.hold, queue: supply.queue, hold: supply.current };
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/queue.test.ts`
Expected: PASS（4件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/queue.ts tests/queue.test.ts
git commit -m "feat: add tile supply with lookahead queue and hold slot"
```

---

### Task 5: ゲーム状態オーケストレーション（game.ts）

**Files:**
- Modify: `src/logic/game.ts`（旧 SameGame 実装を全置換）
- Create: `tests/game.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

```ts
import { describe, it, expect } from "vitest";
import { createGame, dropInColumn, hold } from "../src/logic/game";
import { DEFAULT_CONFIG } from "../src/config";
import { EMPTY } from "../src/logic/board";

// 常に spawnValues[0] (=2) を返す決定的 rng
const rng2 = () => 0;

describe("game", () => {
  it("starts with an empty board, score 0, a supply, and not over", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    expect(state.grid.flat().every((c) => c === EMPTY)).toBe(true);
    expect(state.score).toBe(0);
    expect(state.over).toBe(false);
    expect(state.supply.current).toBe(2);
  });

  it("drops the current tile into the chosen column", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    const { state: next, event } = dropInColumn(state, 0);
    expect(event).not.toBeNull();
    // 2 を落として隣接同値が無いので、最下段 col0 に 2 が残る
    expect(next.grid[DEFAULT_CONFIG.rows - 1][0]).toBe(2);
  });

  it("merges when the dropped tile completes a same-value group and adds score", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    // col0 の最下に 2 を置いておき、もう一つ 2 を落とすと 4 に合体
    state.grid[DEFAULT_CONFIG.rows - 1][0] = 2;
    const { state: next, event } = dropInColumn(state, 0);
    expect(next.grid[DEFAULT_CONFIG.rows - 1][0]).toBe(4);
    expect(next.score).toBeGreaterThan(0);
    expect(event!.gained).toBeGreaterThan(0);
  });

  it("returns null for a drop into a full column (no-op)", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    for (let r = 0; r < DEFAULT_CONFIG.rows; r++) state.grid[r][0] = 8; // col0 を満杯に
    const { event } = dropInColumn(state, 0);
    expect(event).toBeNull();
  });

  it("ends the game when the board becomes full", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    // 1セルだけ空けて全部 8 で埋める（その空きへ落とすと満杯→終了。8 同士が縦に並ぶと合体するので、
    // 合体しない配置にするため最下行だけ別値で埋める）
    const R = DEFAULT_CONFIG.rows;
    const C = DEFAULT_CONFIG.cols;
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        // 市松状に 8 と 16 を置いて隣接合体を防ぐ
        state.grid[r][c] = (r + c) % 2 === 0 ? 8 : 16;
      }
    }
    state.grid[0][0] = EMPTY; // 1マスだけ空ける
    const { state: next, event } = dropInColumn(state, 0); // ここに current(2) が落ちる
    expect(event).not.toBeNull();
    expect(next.over).toBe(true);
  });

  it("hold stores the current tile and does not end the game", () => {
    const state = createGame(DEFAULT_CONFIG, rng2);
    const before = state.supply.current;
    const { state: next } = hold(state);
    expect(next.supply.hold).toBe(before);
    expect(next.over).toBe(false);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/game.test.ts`
Expected: FAIL（旧 game.ts は別 API のため）。

- [ ] **Step 3: `src/logic/game.ts` を全置換**

```ts
import { GameConfig } from "../config";
import { Grid, createEmptyGrid, lowestEmptyRow, isBoardFull } from "./board";
import { resolveMerges } from "./merge";
import { Supply, createSupply, advance, swapHold } from "./queue";

export interface GameState {
  grid: Grid;
  score: number;
  supply: Supply;
  maxTile: number;
  over: boolean;
  config: GameConfig;
  rng: () => number;
}

export interface DropEvent {
  column: number;
  landedRow: number;
  gained: number;
  merges: { value: number; row: number; col: number }[];
  newMaxTile: boolean;
}

export function createGame(cfg: GameConfig, rng: () => number): GameState {
  return {
    grid: createEmptyGrid(cfg.rows, cfg.cols),
    score: 0,
    supply: createSupply(cfg, rng),
    maxTile: 0,
    over: false,
    config: cfg,
    rng,
  };
}

/**
 * 現在タイルを列 col に落とし、合体＆カスケードを解決する。
 * 列が満杯なら何もせず event=null（UIは無視＝別の列を選ぶ）。
 * 注意: `state` を破壊的更新する。返す `state` は同じオブジェクト。
 */
export function dropInColumn(
  state: GameState,
  col: number
): { state: GameState; event: DropEvent | null } {
  if (state.over) return { state, event: null };
  const row = lowestEmptyRow(state.grid, col);
  if (row < 0) return { state, event: null };

  state.grid[row][col] = state.supply.current;
  const result = resolveMerges(state.grid, state.config);
  state.score += result.gained;

  const newMaxTile = result.maxTile > state.maxTile;
  if (newMaxTile) state.maxTile = result.maxTile;

  state.supply = advance(state.supply, state.config, state.rng);
  state.over = isBoardFull(state.grid);

  return {
    state,
    event: {
      column: col,
      landedRow: row,
      gained: result.gained,
      merges: result.merges,
      newMaxTile,
    },
  };
}

/**
 * 現在タイルをストック枠と入れ替える。盤面は変えない。
 * 注意: `state` を破壊的更新する。
 */
export function hold(state: GameState): { state: GameState } {
  if (state.over) return { state };
  state.supply = swapHold(state.supply, state.config, state.rng);
  return { state };
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/game.test.ts`
Expected: PASS（6件）。

- [ ] **Step 5: 全ユニットテストが緑か確認**

Run: `npm test`
Expected: 全スイート（config, board, clusters, gravity, merge, queue, game, storage）PASS。

- [ ] **Step 6: Commit**

```bash
git add src/logic/game.ts tests/game.test.ts
git commit -m "feat: add drop-merge game orchestration (drop, hold, game over)"
```

---

### Task 6: 描画（renderer.ts）

Canvas 描画のためユニットテストではなくブラウザ手動確認で検証する。

**Files:**
- Modify: `src/render/renderer.ts`（全置換）

- [ ] **Step 1: `src/render/renderer.ts` を全置換**

```ts
import { GameState } from "../logic/game";
import { EMPTY } from "../logic/board";
import { tileColor } from "../config";

export interface Layout {
  cellSize: number;
  boardX: number;
  boardY: number;
  hudHeight: number;
  trayY: number;
  trayHeight: number;
  holdRect: { x: number; y: number; w: number; h: number };
}

export function computeLayout(
  state: GameState,
  width: number,
  height: number
): Layout {
  const hudHeight = 56;
  const trayHeight = 96;
  const trayY = height - trayHeight;
  const cols = state.config.cols;
  const rows = state.config.rows;
  const cellSize = Math.floor(
    Math.min(width / cols, (trayY - hudHeight) / rows)
  );
  const boardW = cellSize * cols;
  const boardX = Math.floor((width - boardW) / 2);
  const boardY = hudHeight;
  const holdRect = { x: 14, y: trayY + 16, w: 64, h: 64 };
  return { cellSize, boardX, boardY, hudHeight, trayY, trayHeight, holdRect };
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  value: number,
  x: number,
  y: number,
  size: number
): void {
  const gap = 2;
  ctx.fillStyle = tileColor(value);
  roundRect(ctx, x + gap, y + gap, size - gap * 2, size - gap * 2, 8);
  ctx.fill();
  // ハイランクは発光（育ちの可視化の素）
  if (value >= 64) {
    ctx.save();
    ctx.shadowColor = tileColor(value);
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#3a2b1a";
  ctx.font = `bold ${Math.floor(size * 0.4)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), x + size / 2, y + size / 2 + 1);
}

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  best: number,
  layout: Layout,
  width: number,
  height: number
): void {
  ctx.fillStyle = "#fff4e6";
  ctx.fillRect(0, 0, width, height);

  // HUD
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ff7a59";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(`SCORE ${state.score}`, 14, 12);
  ctx.textAlign = "right";
  ctx.fillStyle = "#999";
  ctx.font = "14px sans-serif";
  ctx.fillText(`BEST ${best}`, width - 14, 18);

  // 盤面の枠
  const { cellSize, boardX, boardY, trayY, holdRect } = layout;
  const rows = state.config.rows;
  const cols = state.config.cols;
  ctx.fillStyle = "#ffe3c2";
  roundRect(ctx, boardX - 4, boardY - 4, cellSize * cols + 8, cellSize * rows + 8, 12);
  ctx.fill();

  // タイル
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = state.grid[r][c];
      if (v === EMPTY) continue;
      drawTile(ctx, v, boardX + c * cellSize, boardY + r * cellSize, cellSize);
    }
  }

  // トレイ: ストック | 現在 | 先読み
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#999";
  ctx.font = "11px sans-serif";

  // ストック枠
  ctx.fillStyle = "#f0e0c0";
  roundRect(ctx, holdRect.x, holdRect.y, holdRect.w, holdRect.h, 10);
  ctx.fill();
  ctx.fillStyle = "#b59";
  ctx.fillText("HOLD", holdRect.x + holdRect.w / 2, trayY + 4);
  if (state.supply.hold !== null) {
    drawTile(ctx, state.supply.hold, holdRect.x, holdRect.y, holdRect.w);
  }

  // 現在タイル（中央）
  const curSize = 64;
  const curX = Math.floor(width / 2 - curSize / 2);
  const curY = trayY + 16;
  ctx.fillStyle = "#999";
  ctx.fillText("NEXT↓", curX + curSize / 2, trayY + 4);
  drawTile(ctx, state.supply.current, curX, curY, curSize);

  // 先読みキュー（右側に小さく）
  const previewSize = 34;
  let px = width - 14 - previewSize;
  const py = trayY + 30;
  for (let i = state.supply.queue.length - 1; i >= 0; i--) {
    drawTile(ctx, state.supply.queue[i], px, py, previewSize);
    px -= previewSize + 4;
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
```

- [ ] **Step 2: Commit**

```bash
git add src/render/renderer.ts
git commit -m "feat: render board, tiles, hold slot, and lookahead queue"
```

---

### Task 7: 入力（input.ts）

**Files:**
- Modify: `src/input.ts`（全置換）

- [ ] **Step 1: `src/input.ts` を全置換**

```ts
import { GameState } from "./logic/game";
import { Layout } from "./render/renderer";

export function canvasPoint(
  canvas: HTMLCanvasElement,
  ev: PointerEvent
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (ev.clientX - rect.left) * scaleX,
    y: (ev.clientY - rect.top) * scaleY,
  };
}

// 盤面のタップ位置から列番号を返す。盤面外なら null。
export function pointToColumn(
  px: number,
  py: number,
  state: GameState,
  layout: Layout
): number | null {
  const { cellSize, boardX, boardY } = layout;
  const rows = state.config.rows;
  const cols = state.config.cols;
  if (py < boardY || py > boardY + rows * cellSize) return null;
  const col = Math.floor((px - boardX) / cellSize);
  if (col < 0 || col >= cols) return null;
  return col;
}

// ストック枠をタップしたか。
export function isHoldTap(px: number, py: number, layout: Layout): boolean {
  const r = layout.holdRect;
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/input.ts
git commit -m "feat: map taps to columns and the hold slot"
```

---

### Task 8: 配線とゲームループ（main.ts）＋ビルド復旧

**Files:**
- Modify: `src/main.ts`（全置換）

- [ ] **Step 1: `src/main.ts` を全置換**

```ts
import { DEFAULT_CONFIG } from "./config";
import { createGame, dropInColumn, hold, GameState } from "./logic/game";
import { computeLayout, render, Layout } from "./render/renderer";
import { canvasPoint, pointToColumn, isHoldTap } from "./input";
import { loadBest, saveBest } from "./storage";
import { createSceneState } from "./scenes";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const WIDTH = 350;
const HEIGHT = 620;
canvas.width = WIDTH;
canvas.height = HEIGHT;

const scenes = createSceneState();
let best = loadBest();
let game: GameState = createGame(DEFAULT_CONFIG, Math.random);
let layout: Layout = computeLayout(game, WIDTH, HEIGHT);

function startGame() {
  game = createGame(DEFAULT_CONFIG, Math.random);
  layout = computeLayout(game, WIDTH, HEIGHT);
  scenes.scene = "play";
}

function endGameIfOver() {
  if (!game.over) return;
  if (game.score > best) {
    best = game.score;
    saveBest(best);
  }
  scenes.scene = "result";
}

function drawTitle() {
  ctx.fillStyle = "#fff4e6";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#ff7a59";
  ctx.font = "bold 40px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Chain Pop", WIDTH / 2, 200);
  ctx.font = "18px sans-serif";
  ctx.fillStyle = "#333";
  ctx.fillText("同じ数字をくっつけて大きく", WIDTH / 2, 290);
  ctx.fillText("タップでスタート", WIDTH / 2, 326);
  ctx.fillStyle = "#999";
  ctx.font = "16px sans-serif";
  ctx.fillText(`BEST ${best}`, WIDTH / 2, 360);
  ctx.textAlign = "left";
}

function drawResult() {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = "bold 34px sans-serif";
  ctx.fillText("GAME OVER", WIDTH / 2, 220);
  ctx.font = "24px sans-serif";
  ctx.fillText(`SCORE ${game.score}`, WIDTH / 2, 290);
  ctx.fillText(`BEST ${best}`, WIDTH / 2, 330);
  ctx.font = "20px sans-serif";
  ctx.fillText("タップでリトライ", WIDTH / 2, 420);
  ctx.textAlign = "left";
}

canvas.addEventListener("pointerdown", (ev) => {
  const p = canvasPoint(canvas, ev);
  if (scenes.scene === "title" || scenes.scene === "result") {
    startGame();
    return;
  }
  if (scenes.scene === "play") {
    if (isHoldTap(p.x, p.y, layout)) {
      hold(game);
      return;
    }
    const col = pointToColumn(p.x, p.y, game, layout);
    if (col !== null) {
      const { event } = dropInColumn(game, col);
      void event; // Phase 2 の演出で購読する
      endGameIfOver();
    }
  }
});

function loop() {
  if (scenes.scene === "title") {
    drawTitle();
  } else if (scenes.scene === "play") {
    render(ctx, game, best, layout, WIDTH, HEIGHT);
  } else if (scenes.scene === "result") {
    render(ctx, game, best, layout, WIDTH, HEIGHT);
    drawResult();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
```

- [ ] **Step 2: アプリ全体のビルド（型チェック）を確認**

Run: `npm run build`
Expected: TypeScript エラー無しで `dist/` 生成。これでリワーク後のビルドが復旧する。

- [ ] **Step 3: 手動確認（ブラウザでプレイ）**

Run: `npm run dev`
Expected:
1. `http://localhost:5173` でタイトル「Chain Pop」。
2. タップで開始。下のトレイに現在タイルと先読み3つ、左にHOLD枠。
3. 盤面の列をタップ → その列に数字が落ちる。
4. 同じ数字が縦横で隣り合うと合体して倍に。連鎖でさらに合体し、スコアが増える。
5. HOLD枠タップで現在タイルを退避／交換できる。
6. 盤面が満杯になると GAME OVER → スコア/ベスト → タップでリトライ。ベストは保持（リロードしても残る）。

- [ ] **Step 4: Commit**

```bash
git add src/main.ts
git commit -m "feat: wire drop-merge game loop into a playable build"
```

---

### Task 9: 仕上げ確認

- [ ] **Step 1: 全テスト緑**

Run: `npm test`
Expected: 全スイート PASS。

- [ ] **Step 2: 型チェック付きビルド**

Run: `npm run build`
Expected: エラー無し。

- [ ] **Step 3: stray .js が無いこと**

Run: `find src tests -name "*.js"`
Expected: 何も出力されない。

- [ ] **Step 4: Commit（必要なら）**

```bash
git add -A
git commit -m "chore: drop-merge core complete" || echo "nothing to commit"
```

---

## Self-Review チェック結果

- **Spec coverage（2026-06-18-chain-pop-merge-design.md）:**
  - 列ドロップ＆着地 → Task 2,5,7,8 ✅
  - 連結同値の×2合体＆カスケード＋コンボ倍率 → Task 3,5 ✅
  - 先読みキュー(3)＋ストック(1)＝運を消す → Task 4,5,6,8 ✅
  - 育ちの可視化（数字色分け＋ハイランク発光）→ Task 1(tileColor),6 ✅
  - ベストスコア保存 → 流用 storage + Task 8 ✅
  - 画面遷移（タイトル/プレイ/リザルト）→ 流用 scenes + Task 8 ✅
  - 終了条件（盤面満杯）→ Task 2(isBoardFull),5 ✅
  - **フェーズ2へ（対象外）:** ドーパミン演出フル（パーティクル/連鎖音/祝福/ハプティクス/BGM）、進化テーマ作り込み、ランキング/デイリー、収益化。
- **Placeholder scan:** プレースホルダ無し。各ステップに実コード。
- **Type consistency:** `Grid/Cell/EMPTY`(board), `Coord`(clusters), `MergeResult`(merge), `Supply`(queue), `GameState/DropEvent`(game), `Layout`(renderer)。`createGame/dropInColumn/hold` のシグネチャは Task 5 定義と Task 8 呼び出しで一致。`tileColor`(config) は Task 1 定義、Task 6 使用で一致。`lowestEmptyRow/isBoardFull`(board) は Task 2 定義、Task 5 使用で一致。

## 次フェーズ（別プラン予定）

Phase 2「ドーパミン演出＋音＋進化テーマ」: `DropEvent`（着地・合体・最高更新）を購読し、合体の弾け／数字ポップ／連鎖音の音程ラダー／最高タイル更新の祝福／ハプティクス／タイル進化の装飾を、`renderer` とは別レイヤー（`effects.ts`, `audio.ts`）として追加。ロジックには手を入れない。
