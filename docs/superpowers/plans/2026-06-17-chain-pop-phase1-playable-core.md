# Chain Pop v1 — Playable Core (Phase 1 of 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ブラウザで実際に遊べる「Chain Pop」のコア（タップ消し＋重力＋せり上がり＋指数スコア＋フィーバー＋難化＋ベストスコア）を、純粋ロジックはテスト駆動で構築する。

**Architecture:** ゲームロジック（純粋関数・副作用なし・単体テスト可能）と、描画/入力/画面遷移/保存（ブラウザ依存・手動確認）を分離する。ロジックは `grid[row][col]`（row 0 = 上端）で盤面を持ち、アクションを受けて新しい状態とイベントを返す。描画・入力はその状態を読むだけ。

**Tech Stack:** TypeScript + Vite（開発サーバ/ビルド） + Vitest（ユニットテスト） + HTML5 Canvas（描画）。フレームワーク無し・軽量。

**設計思想の要点:**
- 重力は「各列で非空セルを下に詰める」。新ブロックは「下からせり上がる行」で供給。上端あふれ＝ゲームオーバー。
- スコアは塊サイズの指数（`base * size^exponent`）。大きく消すほど指数的に高得点＝我慢のジレンマ。
- フィーバーは連続クリアでゲージが溜まり、満タンで一定時間 倍率アップ。
- 難化：せり上がり間隔が徐々に短く／色数が徐々に増える。
- 調整値はすべて `config.ts` に集約し、試作で触りやすくする。

**前提（ユーザー環境）:** Windows。Node.js（v18+）のインストールが必要。フェーズ2でドーパミン演出と音を追加する。

---

## File Structure

- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` — プロジェクト基盤
- `src/config.ts` — 調整可能パラメータ＋カラーパレット
- `src/logic/board.ts` — 盤面の型・生成・複製・乱数色
- `src/logic/clusters.ts` — 同色連結クラスタ探索（フラッドフィル）
- `src/logic/gravity.ts` — 重力（各列で下詰め）
- `src/logic/rising.ts` — せり上がり・あふれ判定
- `src/logic/score.ts` — クラスタ得点（指数）
- `src/logic/fever.ts` — フィーバー状態管理
- `src/logic/difficulty.ts` — 進行に応じた色数・せり上がり間隔
- `src/logic/game.ts` — 状態オーケストレーション（createGame/tapCell/tick）
- `src/storage.ts` — ベストスコア永続化（localStorage）
- `src/render/renderer.ts` — Canvas 描画（盤面＋HUD）
- `src/input.ts` — ポインタ → グリッド座標 → tap
- `src/scenes.ts` — タイトル/プレイ/リザルトの状態機械
- `src/main.ts` — エントリ・ゲームループ配線
- `tests/*.test.ts` — 各ロジックのユニットテスト

---

### Task 0: プロジェクト基盤のセットアップ

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `.gitignore`

- [ ] **Step 1: Node.js の確認**

Run: `node -v`
Expected: `v18.x` 以上が表示される。未インストールならユーザーに https://nodejs.org/ からLTS版の導入を案内する。

- [ ] **Step 2: `package.json` を作成**

```json
{
  "name": "chain-pop",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "vitest": "^1.5.0"
  }
}
```

- [ ] **Step 3: `tsconfig.json` を作成**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "types": ["vitest/globals"]
  },
  "include": ["src", "tests"]
}
```

- [ ] **Step 4: `vite.config.ts` を作成**

```ts
import { defineConfig } from "vite";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
  },
});
```

- [ ] **Step 5: `index.html` を作成**

```html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>Chain Pop</title>
    <style>
      html, body { margin: 0; height: 100%; background: #fff4e6; overflow: hidden; }
      body { display: flex; align-items: center; justify-content: center; }
      #game { touch-action: none; background: #ffe3c2; border-radius: 16px; }
    </style>
  </head>
  <body>
    <canvas id="game"></canvas>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 6: 仮の `src/main.ts` を作成**

```ts
const canvas = document.getElementById("game") as HTMLCanvasElement;
canvas.width = 350;
canvas.height = 600;
const ctx = canvas.getContext("2d")!;
ctx.fillStyle = "#ff7a8a";
ctx.font = "24px sans-serif";
ctx.fillText("Chain Pop: setup OK", 30, 60);
```

- [ ] **Step 7: `.gitignore` を作成**

```
node_modules/
dist/
.superpowers/
```

- [ ] **Step 8: 依存をインストール**

Run: `npm install`
Expected: `node_modules/` が作られ、エラーなく完了。

- [ ] **Step 9: テストランナーが動くことを確認**

Run: `npm test`
Expected: テストが無い旨のメッセージ（exit 0、または "No test files found"）。クラッシュしなければOK。

- [ ] **Step 10: 開発サーバ起動を確認（手動）**

Run: `npm run dev`
Expected: `http://localhost:5173` が表示される。ブラウザで開くと "Chain Pop: setup OK" が見える。確認後 Ctrl+C で停止。

- [ ] **Step 11: Commit**

```bash
git init
git add -A
git commit -m "chore: scaffold Chain Pop project (vite + ts + vitest)"
```

---

### Task 1: 調整パラメータとカラーパレット

**Files:**
- Create: `src/config.ts`
- Test: `tests/config.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/config.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/config.test.ts`
Expected: FAIL — `Cannot find module '../src/config'`.

- [ ] **Step 3: Write minimal implementation**

`src/config.ts`:
```ts
export interface GameConfig {
  cols: number;
  rows: number;
  initialFilledRows: number;
  minCluster: number;

  startColors: number;
  maxColors: number;
  colorIncreaseEvery: number; // この回数せり上がるごとに色数 +1

  riseIntervalMs: number;
  minRiseIntervalMs: number;
  riseAccelPerRise: number; // せり上がる度に間隔をこのms短縮

  scoreBase: number;
  scoreExponent: number;

  feverPerClear: number;     // 1ブロック消す毎にゲージ加算
  feverMax: number;
  feverDrainPerSec: number;  // 非フィーバー時のゲージ自然減衰
  feverDurationMs: number;
  feverMultiplier: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  cols: 7,
  rows: 12,
  initialFilledRows: 5,
  minCluster: 2,

  startColors: 4,
  maxColors: 5,
  colorIncreaseEvery: 8,

  riseIntervalMs: 6000,
  minRiseIntervalMs: 2500,
  riseAccelPerRise: 150,

  scoreBase: 10,
  scoreExponent: 1.6,

  feverPerClear: 6,
  feverMax: 100,
  feverDrainPerSec: 8,
  feverDurationMs: 6000,
  feverMultiplier: 2,
};

// キャンディ系パレット（色番号 0..n-1 に対応）
export const PALETTE: string[] = [
  "#ff7a8a", // pink
  "#ffd24c", // yellow
  "#7ed3ff", // blue
  "#a4e86b", // green
  "#c79bff", // purple
];
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/config.test.ts`
Expected: PASS（3件）。

- [ ] **Step 5: Commit**

```bash
git add src/config.ts tests/config.test.ts
git commit -m "feat: add tunable game config and candy palette"
```

---

### Task 2: 盤面（board）

**Files:**
- Create: `src/logic/board.ts`
- Test: `tests/board.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/board.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import {
  EMPTY,
  createEmptyGrid,
  cloneGrid,
  randomColor,
  createInitialGrid,
} from "../src/logic/board";

// 決定的な擬似乱数（テスト用）
function seqRng(values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

describe("board", () => {
  it("creates an empty grid of the right shape filled with EMPTY", () => {
    const g = createEmptyGrid(3, 2);
    expect(g.length).toBe(3);
    expect(g[0].length).toBe(2);
    expect(g.flat().every((c) => c === EMPTY)).toBe(true);
  });

  it("clones a grid without sharing references", () => {
    const g = createEmptyGrid(2, 2);
    const c = cloneGrid(g);
    c[0][0] = 1;
    expect(g[0][0]).toBe(EMPTY);
  });

  it("randomColor returns an int in [0, numColors)", () => {
    expect(randomColor(4, () => 0)).toBe(0);
    expect(randomColor(4, () => 0.999)).toBe(3);
  });

  it("fills only the bottom N rows in the initial grid", () => {
    const g = createInitialGrid(4, 2, 2, 3, seqRng([0.1]));
    // 上2行は空、下2行は埋まっている
    expect(g[0].every((c) => c === EMPTY)).toBe(true);
    expect(g[1].every((c) => c === EMPTY)).toBe(true);
    expect(g[2].every((c) => c !== EMPTY)).toBe(true);
    expect(g[3].every((c) => c !== EMPTY)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/board.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/board'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/board.ts`:
```ts
export type Cell = number; // -1 = 空, 0..n-1 = 色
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

export function randomColor(numColors: number, rng: () => number): Cell {
  return Math.min(numColors - 1, Math.floor(rng() * numColors));
}

export function createInitialGrid(
  rows: number,
  cols: number,
  filledRows: number,
  numColors: number,
  rng: () => number
): Grid {
  const grid = createEmptyGrid(rows, cols);
  for (let r = rows - filledRows; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      grid[r][c] = randomColor(numColors, rng);
    }
  }
  return grid;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/board.test.ts`
Expected: PASS（4件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/board.ts tests/board.test.ts
git commit -m "feat: add board grid creation, cloning, random color"
```

---

### Task 3: クラスタ探索（clusters）

**Files:**
- Create: `src/logic/clusters.ts`
- Test: `tests/clusters.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/clusters.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { findCluster } from "../src/logic/clusters";
import { EMPTY, Grid } from "../src/logic/board";

describe("findCluster", () => {
  it("returns connected same-color cells (4-directional)", () => {
    const g: Grid = [
      [0, 0, 1],
      [1, 0, 1],
      [2, 2, 2],
    ];
    const cluster = findCluster(g, 0, 0);
    // (0,0)(0,1)(1,1) が同色0で連結
    expect(cluster.sort()).toEqual(
      [
        [0, 0],
        [0, 1],
        [1, 1],
      ].sort()
    );
  });

  it("does not connect diagonally", () => {
    const g: Grid = [
      [0, 1],
      [1, 0],
    ];
    expect(findCluster(g, 0, 0)).toEqual([[0, 0]]);
  });

  it("returns empty array for an EMPTY cell", () => {
    const g: Grid = [[EMPTY, 0]];
    expect(findCluster(g, 0, 0)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/clusters.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/clusters'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/clusters.ts`:
```ts
import { EMPTY, Grid } from "./board";

export type Coord = [number, number];

export function findCluster(grid: Grid, row: number, col: number): Coord[] {
  const color = grid[row][col];
  if (color === EMPTY) return [];

  const rows = grid.length;
  const cols = grid[0].length;
  const seen = new Set<string>();
  const stack: Coord[] = [[row, col]];
  const result: Coord[] = [];

  while (stack.length > 0) {
    const [r, c] = stack.pop()!;
    const key = `${r},${c}`;
    if (seen.has(key)) continue;
    if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
    if (grid[r][c] !== color) continue;
    seen.add(key);
    result.push([r, c]);
    stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
  }
  return result;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/clusters.test.ts`
Expected: PASS（3件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/clusters.ts tests/clusters.test.ts
git commit -m "feat: add 4-directional same-color cluster flood fill"
```

---

### Task 4: 重力（gravity）

**Files:**
- Create: `src/logic/gravity.ts`
- Test: `tests/gravity.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/gravity.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { applyGravity } from "../src/logic/gravity";
import { EMPTY, Grid } from "../src/logic/board";

describe("applyGravity", () => {
  it("drops non-empty cells to the bottom of each column", () => {
    const g: Grid = [
      [0, EMPTY],
      [EMPTY, 1],
      [2, EMPTY],
    ];
    applyGravity(g);
    expect(g).toEqual([
      [EMPTY, EMPTY],
      [EMPTY, EMPTY],
      [2, 1],
    ]);
  });

  it("keeps relative order within a column", () => {
    const g: Grid = [
      [0],
      [EMPTY],
      [1],
    ];
    applyGravity(g);
    expect(g).toEqual([[EMPTY], [0], [1]]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/gravity.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/gravity'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/gravity.ts`:
```ts
import { EMPTY, Grid } from "./board";

export function applyGravity(grid: Grid): void {
  const rows = grid.length;
  const cols = grid[0].length;
  for (let c = 0; c < cols; c++) {
    // 列の非空セルを下から順に詰める
    let writeRow = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      if (grid[r][c] !== EMPTY) {
        const v = grid[r][c];
        grid[r][c] = EMPTY;
        grid[writeRow][c] = v;
        writeRow--;
      }
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/gravity.test.ts`
Expected: PASS（2件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/gravity.ts tests/gravity.test.ts
git commit -m "feat: add downward gravity per column"
```

---

### Task 5: せり上がり（rising）

**Files:**
- Create: `src/logic/rising.ts`
- Test: `tests/rising.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/rising.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { wouldOverflow, riseOneRow } from "../src/logic/rising";
import { EMPTY, Grid } from "../src/logic/board";

describe("rising", () => {
  it("wouldOverflow is true when the top row has any block", () => {
    const full: Grid = [
      [0, EMPTY],
      [1, 2],
    ];
    expect(wouldOverflow(full)).toBe(true);
  });

  it("wouldOverflow is false when the top row is all empty", () => {
    const ok: Grid = [
      [EMPTY, EMPTY],
      [1, 2],
    ];
    expect(wouldOverflow(ok)).toBe(false);
  });

  it("shifts every row up by one and adds a new bottom row", () => {
    const g: Grid = [
      [EMPTY, EMPTY],
      [0, 1],
    ];
    riseOneRow(g, 1, () => 0); // 色数1 → 新行は全部色0
    expect(g).toEqual([
      [0, 1],
      [0, 0],
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/rising.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/rising'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/rising.ts`:
```ts
import { EMPTY, Grid, randomColor } from "./board";

export function wouldOverflow(grid: Grid): boolean {
  return grid[0].some((c) => c !== EMPTY);
}

export function riseOneRow(
  grid: Grid,
  numColors: number,
  rng: () => number
): void {
  const rows = grid.length;
  const cols = grid[0].length;
  // 各行を1つ上にずらす
  for (let r = 0; r < rows - 1; r++) {
    grid[r] = grid[r + 1];
  }
  // 最下段に新しいランダム行
  grid[rows - 1] = Array.from({ length: cols }, () =>
    randomColor(numColors, rng)
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/rising.test.ts`
Expected: PASS（3件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/rising.ts tests/rising.test.ts
git commit -m "feat: add rising bottom row and overflow detection"
```

---

### Task 6: 得点計算（score）

**Files:**
- Create: `src/logic/score.ts`
- Test: `tests/score.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/score.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { clusterScore } from "../src/logic/score";
import { DEFAULT_CONFIG } from "../src/config";

describe("clusterScore", () => {
  it("is base * size^exponent rounded", () => {
    const cfg = { ...DEFAULT_CONFIG, scoreBase: 10, scoreExponent: 2 };
    expect(clusterScore(3, cfg)).toBe(90); // 10 * 3^2
  });

  it("rewards bigger clears super-linearly", () => {
    const cfg = DEFAULT_CONFIG;
    const four = clusterScore(4, cfg);
    const two = clusterScore(2, cfg);
    // 倍のサイズで2倍より多く得点（指数効果）
    expect(four).toBeGreaterThan(two * 2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/score.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/score'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/score.ts`:
```ts
import { GameConfig } from "../config";

export function clusterScore(size: number, cfg: GameConfig): number {
  return Math.round(cfg.scoreBase * Math.pow(size, cfg.scoreExponent));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/score.test.ts`
Expected: PASS（2件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/score.ts tests/score.test.ts
git commit -m "feat: add exponential cluster scoring"
```

---

### Task 7: フィーバー（fever）

**Files:**
- Create: `src/logic/fever.ts`
- Test: `tests/fever.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/fever.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/fever.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/fever'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/fever.ts`:
```ts
import { GameConfig } from "../config";

export interface FeverState {
  gauge: number; // 0..feverMax
  activeMs: number; // 残りフィーバー時間（ms）
}

export function createFever(): FeverState {
  return { gauge: 0, activeMs: 0 };
}

export function feverActive(state: FeverState): boolean {
  return state.activeMs > 0;
}

export function addFever(
  state: FeverState,
  clusterSize: number,
  cfg: GameConfig
): { state: FeverState; triggered: boolean } {
  if (state.activeMs > 0) {
    return { state, triggered: false }; // フィーバー中はゲージを溜めない
  }
  const gauge = state.gauge + clusterSize * cfg.feverPerClear;
  if (gauge >= cfg.feverMax) {
    return {
      state: { gauge: 0, activeMs: cfg.feverDurationMs },
      triggered: true,
    };
  }
  return { state: { gauge, activeMs: 0 }, triggered: false };
}

export function tickFever(
  state: FeverState,
  dtMs: number,
  cfg: GameConfig
): FeverState {
  if (state.activeMs > 0) {
    return { gauge: 0, activeMs: Math.max(0, state.activeMs - dtMs) };
  }
  const gauge = Math.max(0, state.gauge - (cfg.feverDrainPerSec * dtMs) / 1000);
  return { gauge, activeMs: 0 };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/fever.test.ts`
Expected: PASS（4件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/fever.ts tests/fever.test.ts
git commit -m "feat: add fever gauge, trigger, and timer"
```

---

### Task 8: 難化（difficulty）

**Files:**
- Create: `src/logic/difficulty.ts`
- Test: `tests/difficulty.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/difficulty.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/difficulty.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/difficulty'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/difficulty.ts`:
```ts
import { GameConfig } from "../config";

export function currentColors(riseCount: number, cfg: GameConfig): number {
  const extra = Math.floor(riseCount / cfg.colorIncreaseEvery);
  return Math.min(cfg.maxColors, cfg.startColors + extra);
}

export function currentRiseInterval(riseCount: number, cfg: GameConfig): number {
  const interval = cfg.riseIntervalMs - riseCount * cfg.riseAccelPerRise;
  return Math.max(cfg.minRiseIntervalMs, interval);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/difficulty.test.ts`
Expected: PASS（2件）。

- [ ] **Step 5: Commit**

```bash
git add src/logic/difficulty.ts tests/difficulty.test.ts
git commit -m "feat: add difficulty scaling for colors and rise interval"
```

---

### Task 9: ゲーム状態オーケストレーション（game）

**Files:**
- Create: `src/logic/game.ts`
- Test: `tests/game.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/game.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { createGame, tapCell, tick } from "../src/logic/game";
import { DEFAULT_CONFIG } from "../src/config";
import { EMPTY } from "../src/logic/board";

function constRng(v: number) {
  return () => v;
}

describe("game", () => {
  it("ignores a tap on a cluster smaller than minCluster", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    // 単独セルを作る: 盤面を上書きして孤立色にする
    state.grid = state.grid.map((row) => row.map(() => 0));
    state.grid[0][0] = 1; // 孤立（minCluster=2 未満）
    const before = state.score;
    const { state: next, event } = tapCell(state, 0, 0);
    expect(event).toBeNull();
    expect(next.score).toBe(before);
  });

  it("clears a cluster, adds exponential score, and applies gravity", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    // 全マス色0にして、左下2x1の塊をタップ
    state.grid = state.grid.map((row) => row.map(() => 0));
    const { state: next, event } = tapCell(state, DEFAULT_CONFIG.rows - 1, 0);
    expect(event).not.toBeNull();
    expect(next.score).toBeGreaterThan(0);
    // 一番上の行は重力で空になっている（全消し→落下後、上は空）
    expect(next.grid[0].every((c) => c === EMPTY)).toBe(true);
  });

  it("rises after the interval elapses and increments riseCount", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    const { state: next, risen } = tick(state, DEFAULT_CONFIG.riseIntervalMs + 1);
    expect(risen).toBe(true);
    expect(next.riseCount).toBe(1);
  });

  it("ends the game when a rise would overflow the top", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    // 盤面を全マス埋める（上端に到達）
    state.grid = state.grid.map((row) => row.map(() => 0));
    const { state: next, over } = tick(state, DEFAULT_CONFIG.riseIntervalMs + 1);
    expect(over).toBe(true);
    expect(next.over).toBe(true);
  });

  it("does not advance once the game is over", () => {
    const state = createGame(DEFAULT_CONFIG, constRng(0));
    state.over = true;
    const { event } = tapCell(state, DEFAULT_CONFIG.rows - 1, 0);
    expect(event).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/game.test.ts`
Expected: FAIL — `Cannot find module '../src/logic/game'`.

- [ ] **Step 3: Write minimal implementation**

`src/logic/game.ts`:
```ts
import { GameConfig } from "../config";
import { Grid, createInitialGrid, EMPTY } from "./board";
import { findCluster, Coord } from "./clusters";
import { applyGravity } from "./gravity";
import { wouldOverflow, riseOneRow } from "./rising";
import { clusterScore } from "./score";
import {
  FeverState,
  createFever,
  addFever,
  tickFever,
  feverActive,
} from "./fever";
import { currentColors, currentRiseInterval } from "./difficulty";

export interface GameState {
  grid: Grid;
  score: number;
  fever: FeverState;
  riseCount: number;
  timeSinceRiseMs: number;
  over: boolean;
  config: GameConfig;
  rng: () => number;
}

export interface ClearEvent {
  cells: Coord[];
  gained: number;
  feverTriggered: boolean;
}

export function createGame(cfg: GameConfig, rng: () => number): GameState {
  return {
    grid: createInitialGrid(
      cfg.rows,
      cfg.cols,
      cfg.initialFilledRows,
      cfg.startColors,
      rng
    ),
    score: 0,
    fever: createFever(),
    riseCount: 0,
    timeSinceRiseMs: 0,
    over: false,
    config: cfg,
    rng,
  };
}

export function tapCell(
  state: GameState,
  row: number,
  col: number
): { state: GameState; event: ClearEvent | null } {
  if (state.over) return { state, event: null };
  const cluster = findCluster(state.grid, row, col);
  if (cluster.length < state.config.minCluster) {
    return { state, event: null };
  }

  for (const [r, c] of cluster) {
    state.grid[r][c] = EMPTY;
  }
  applyGravity(state.grid);

  const base = clusterScore(cluster.length, state.config);
  const multiplier = feverActive(state.fever) ? state.config.feverMultiplier : 1;
  const gained = base * multiplier;
  state.score += gained;

  const { state: fever, triggered } = addFever(
    state.fever,
    cluster.length,
    state.config
  );
  state.fever = fever;

  return {
    state,
    event: { cells: cluster, gained, feverTriggered: triggered },
  };
}

export function tick(
  state: GameState,
  dtMs: number
): { state: GameState; risen: boolean; over: boolean } {
  if (state.over) return { state, risen: false, over: true };

  state.fever = tickFever(state.fever, dtMs, state.config);
  state.timeSinceRiseMs += dtMs;

  const interval = currentRiseInterval(state.riseCount, state.config);
  let risen = false;
  if (state.timeSinceRiseMs >= interval) {
    state.timeSinceRiseMs = 0;
    if (wouldOverflow(state.grid)) {
      state.over = true;
      return { state, risen: false, over: true };
    }
    const colors = currentColors(state.riseCount, state.config);
    riseOneRow(state.grid, colors, state.rng);
    state.riseCount += 1;
    risen = true;
  }
  return { state, risen, over: state.over };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/game.test.ts`
Expected: PASS（5件）。

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: 全テストPASS（config/board/clusters/gravity/rising/score/fever/difficulty/game）。

- [ ] **Step 6: Commit**

```bash
git add src/logic/game.ts tests/game.test.ts
git commit -m "feat: add game orchestration (tap, score, fever, rise, game over)"
```

---

### Task 10: ベストスコア保存（storage）

**Files:**
- Create: `src/storage.ts`
- Test: `tests/storage.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/storage.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/storage.test.ts`
Expected: FAIL — `Cannot find module '../src/storage'`.

- [ ] **Step 3: Write minimal implementation**

`src/storage.ts`:
```ts
const KEY = "chainpop.best";

export function loadBest(): number {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

export function saveBest(score: number): void {
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    // localStorage 不可の環境では黙って無視
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/storage.test.ts`
Expected: PASS（2件）。

- [ ] **Step 5: Commit**

```bash
git add src/storage.ts tests/storage.test.ts
git commit -m "feat: add best score persistence via localStorage"
```

---

### Task 11: 描画（renderer）

レンダラは Canvas 描画のため、ユニットテストではなくブラウザでの手動確認で検証する。

**Files:**
- Create: `src/render/renderer.ts`

- [ ] **Step 1: Implement the renderer**

`src/render/renderer.ts`:
```ts
import { GameState } from "../logic/game";
import { EMPTY } from "../logic/board";
import { PALETTE } from "../config";
import { feverActive } from "../logic/fever";

export interface Layout {
  cellSize: number;
  boardX: number;
  boardY: number;
  hudHeight: number;
}

export function computeLayout(
  state: GameState,
  width: number,
  height: number
): Layout {
  const hudHeight = 70;
  const cols = state.config.cols;
  const rows = state.config.rows;
  const cellSize = Math.floor(
    Math.min(width / cols, (height - hudHeight) / rows)
  );
  const boardW = cellSize * cols;
  const boardX = Math.floor((width - boardW) / 2);
  const boardY = hudHeight;
  return { cellSize, boardX, boardY, hudHeight };
}

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  best: number,
  layout: Layout,
  width: number,
  height: number
): void {
  // 背景（フィーバー中は色を変える）
  ctx.fillStyle = feverActive(state.fever) ? "#fff0f5" : "#fff4e6";
  ctx.fillRect(0, 0, width, height);

  // HUD
  ctx.fillStyle = "#ff7a59";
  ctx.font = "bold 22px sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(`SCORE ${state.score}`, 14, 12);
  ctx.fillStyle = "#999";
  ctx.font = "14px sans-serif";
  ctx.fillText(`BEST ${best}`, 14, 40);

  // フィーバーゲージ
  const gaugeW = 120;
  const gaugeX = width - gaugeW - 14;
  ctx.fillStyle = "#f0e0c0";
  ctx.fillRect(gaugeX, 20, gaugeW, 14);
  const ratio = feverActive(state.fever)
    ? 1
    : Math.min(1, state.fever.gauge / state.config.feverMax);
  ctx.fillStyle = feverActive(state.fever) ? "#ff2d95" : "#ffd24c";
  ctx.fillRect(gaugeX, 20, gaugeW * ratio, 14);

  // 盤面
  const { cellSize, boardX, boardY } = layout;
  const gap = 2;
  for (let r = 0; r < state.config.rows; r++) {
    for (let c = 0; c < state.config.cols; c++) {
      const cell = state.grid[r][c];
      if (cell === EMPTY) continue;
      const x = boardX + c * cellSize;
      const y = boardY + r * cellSize;
      ctx.fillStyle = PALETTE[cell % PALETTE.length];
      roundRect(ctx, x + gap, y + gap, cellSize - gap * 2, cellSize - gap * 2, 8);
      ctx.fill();
    }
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
git commit -m "feat: add canvas renderer for board and HUD"
```

---

### Task 12: 入力（input）

**Files:**
- Create: `src/input.ts`

- [ ] **Step 1: Implement input mapping**

`src/input.ts`:
```ts
import { GameState } from "./logic/game";
import { Layout } from "./render/renderer";

// キャンバス上の座標 → グリッド座標。盤面外なら null。
export function pointToCell(
  px: number,
  py: number,
  state: GameState,
  layout: Layout
): { row: number; col: number } | null {
  const { cellSize, boardX, boardY } = layout;
  const col = Math.floor((px - boardX) / cellSize);
  const row = Math.floor((py - boardY) / cellSize);
  if (row < 0 || row >= state.config.rows) return null;
  if (col < 0 || col >= state.config.cols) return null;
  return { row, col };
}

// canvas のクリック座標をデバイスピクセル比込みで取得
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
```

- [ ] **Step 2: Commit**

```bash
git add src/input.ts
git commit -m "feat: add pointer-to-grid input mapping"
```

---

### Task 13: 画面遷移とゲームループ（scenes + main）

**Files:**
- Create: `src/scenes.ts`
- Modify: `src/main.ts`（Task 0 の仮実装を置き換え）

- [ ] **Step 1: Implement the scene state machine**

`src/scenes.ts`:
```ts
export type Scene = "title" | "play" | "result";

export interface SceneState {
  scene: Scene;
}

export function createSceneState(): SceneState {
  return { scene: "title" };
}
```

- [ ] **Step 2: Wire everything in `src/main.ts`（仮実装を全置換）**

`src/main.ts`:
```ts
import { DEFAULT_CONFIG } from "./config";
import { createGame, tapCell, tick, GameState } from "./logic/game";
import { computeLayout, render, Layout } from "./render/renderer";
import { pointToCell, canvasPoint } from "./input";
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

function drawTitle() {
  ctx.fillStyle = "#fff4e6";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#ff7a59";
  ctx.font = "bold 40px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Chain Pop", WIDTH / 2, 200);
  ctx.font = "20px sans-serif";
  ctx.fillStyle = "#333";
  ctx.fillText("タップでスタート", WIDTH / 2, 320);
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
  if (scenes.scene === "title") {
    startGame();
    return;
  }
  if (scenes.scene === "result") {
    startGame();
    return;
  }
  if (scenes.scene === "play") {
    const cell = pointToCell(p.x, p.y, game, layout);
    if (cell) {
      tapCell(game, cell.row, cell.col);
    }
  }
});

let lastTime = performance.now();
function loop(now: number) {
  const dt = now - lastTime;
  lastTime = now;

  if (scenes.scene === "play") {
    tick(game, dt);
    render(ctx, game, best, layout, WIDTH, HEIGHT);
    if (game.over) {
      if (game.score > best) {
        best = game.score;
        saveBest(best);
      }
      scenes.scene = "result";
    }
  } else if (scenes.scene === "title") {
    drawTitle();
  } else if (scenes.scene === "result") {
    render(ctx, game, best, layout, WIDTH, HEIGHT);
    drawResult();
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
```

- [ ] **Step 3: 手動確認（ブラウザでプレイ）**

Run: `npm run dev`
Expected:
1. `http://localhost:5173` を開くとタイトル「Chain Pop」が出る。
2. タップでゲーム開始。盤面下部にキャンディが並ぶ。
3. 同色2個以上の塊をタップ → 消えて上のブロックが落下、スコアが増える。
4. 大きな塊ほどスコアが跳ねる（指数効果）。
5. 放置すると一定間隔で下からせり上がる。せり上がりで上端を超えると GAME OVER。
6. リザルトでスコア／ベスト表示。タップでリトライ。ベストが更新・保持される（リロードしても残る）。

問題があれば該当タスクのロジック/描画を見直す（ロジックの不具合は対応するユニットテストを追加して再現→修正）。

- [ ] **Step 4: Commit**

```bash
git add src/scenes.ts src/main.ts
git commit -m "feat: wire scenes and game loop into a playable build"
```

---

### Task 14: 仕上げ確認

- [ ] **Step 1: 全テスト緑を確認**

Run: `npm test`
Expected: 全スイートPASS。

- [ ] **Step 2: 型チェック付きビルドを確認**

Run: `npm run build`
Expected: TypeScript エラーなしで `dist/` が生成される。

- [ ] **Step 3: Commit（必要なら）**

```bash
git add -A
git commit -m "chore: phase 1 playable core complete" || echo "nothing to commit"
```

---

## Self-Review チェック結果

- **Spec coverage:**
  - コアループ（タップ消し・落下・補充＝せり上がり）→ Task 3,4,5,9,13 ✅
  - リスク＆リターン指数スコア → Task 6,9 ✅
  - フィーバー → Task 7,9、描画ゲージ Task 11 ✅
  - 難化（色数・せり上がり間隔）→ Task 8,9 ✅
  - ベストスコア端末内保存 → Task 10,13 ✅
  - 画面遷移（タイトル/プレイ/リザルト）→ Task 13 ✅
  - 見た目：キャンディ系パレット → Task 1,11 ✅
  - 終了条件（あふれ）→ Task 5,9 ✅
  - **フェーズ2へ送る（このプランの対象外）:** ドーパミン演出（パーティクル・数字ポップ・シェイク・祝福）、効果音/BGM、ハプティクス。
- **Placeholder scan:** プレースホルダなし。各ステップに実コードあり。
- **Type consistency:** `Grid`/`Cell`/`EMPTY`（board.ts）、`Coord`（clusters.ts）、`FeverState`（fever.ts）、`GameState`/`ClearEvent`（game.ts）、`Layout`（renderer.ts）を全タスクで一貫使用。`tapCell`/`tick`/`createGame` のシグネチャは Task 9 の定義と Task 13 の呼び出しで一致。

## 次のフェーズ（別プランで作成予定）

Phase 2「ドーパミン演出＆音」: `ClearEvent`（消したセル・獲得点・フィーバー発火）を購読して、パーティクル・`+点数`ポップ・画面シェイク/ズーム・連鎖音の音程ラダー・フィーバー演出・ベスト更新の紙吹雪・ハプティクスを追加する。レンダラとは別レイヤー（`src/render/effects.ts`, `src/audio.ts`）として実装し、ロジックには手を入れない。
