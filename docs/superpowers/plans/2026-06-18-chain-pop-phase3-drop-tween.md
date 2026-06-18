# Chain Pop — Phase 3: Drop & Cascade Tween (A1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 落としたタイルが列を落ちて着地し、連鎖（カスケード）が1段ずつ時間差で「タンッ、タンッ」と解決し、合体セルがポップする“軽量トゥイーン（A1）”を、ロジックを汚さずに追加する。アニメ中は入力ロック。

**Architecture:** ロジック（`dropInColumn`）は従来通り**即座に最終状態へ更新**する（テスト・正しさは不変）。アニメは、同じ決定的処理を**クローン盤面でリプレイ**して得た「各waveのスナップショット」と「落下情報」を `DropAnimator` が時間で再生する。描画は `render` が、アニメ中は実盤面の代わりに**アニメ用の盤面＋セル拡大（ポップ）＋落下中タイル**を描く。Phase 2 の効果音/パーティクルは、アニメの各wave表示に同期して発火する。

**Tech Stack:** TypeScript + Vite + Vitest + Canvas。

**方針:** タイルに永続IDは持たせない（A1）。重力で詰まる動きは“スナップショットの切替＋ポップ”で表現（1段ずつ時間差なので滑らかに見える）。完全な全タイル・スライド（A2）は将来の別プラン。

---

## File Structure

- `src/logic/merge.ts` — 変更。`resolveMerges` に任意の `snapshots?: Grid[]` を追加（渡されたら各wave後の盤面クローンを記録。挙動不変）。
- `src/dropplan.ts` — 新規。`planDrop(before, col, row, value, cfg)` → `{ placed, snapshots, merges }`（アニメ用リプレイ）。
- `src/dropanim.ts` — 新規。`DropAnimator`（落下→着地→各wave表示のタイムライン。`update(dt)`、表示用の盤面/ポップ/落下タイル、`takeShownWaves()`）。
- `src/render/renderer.ts` — 変更。`drawBoardTiles` を切り出し、`render` に任意の `anim`（描画盤面・ポップ倍率・落下タイル）を渡せるようにする。
- `src/main.ts` — 変更。ドロップ時に plan を作り Animator 開始＋入力ロック。ループで Animator 更新、表示中の wave に合わせて Phase2 演出/音を発火。

---

### Task 1: resolveMerges に snapshots 記録を追加

**Files:**
- Modify: `src/logic/merge.ts`, `tests/merge.test.ts`

- [ ] **Step 1: 失敗するテストを追記**

`tests/merge.test.ts` の `describe("resolveMerges", ...)` に追加:
```ts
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
    expect(snaps[0]).toEqual([[EMPTY], [EMPTY], [4]]); // 2+2→4 落下後
    expect(snaps[1]).toEqual([[EMPTY], [EMPTY], [8]]); // 4+4→8 落下後
    // スナップショットは独立クローン（後続の変化に影響されない）
    expect(snaps[0]).not.toBe(g);
  });
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/merge.test.ts`
Expected: FAIL（4引数目が未対応）。

- [ ] **Step 3: 実装**

`src/logic/merge.ts`:
- import に `cloneGrid` を追加（`import { EMPTY, Grid, cloneGrid } from "./board";`）。
- `resolveMerges` のシグネチャを
  `export function resolveMerges(grid: Grid, cfg: GameConfig, preferred: Coord | null = null, snapshots?: Grid[]): MergeResult {`
  に変更。
- ループ内、`applyGravity(grid); wave++;` の直後（applyGravity の後）に:
  ```ts
    if (snapshots) snapshots.push(cloneGrid(grid));
  ```
  を追加（applyGravity と wave++ の間）。具体的には:
  ```ts
    applyGravity(grid);
    if (snapshots) snapshots.push(cloneGrid(grid));
    wave++;
  ```

- [ ] **Step 4: テスト成功＋全テスト**

Run: `npx vitest run tests/merge.test.ts && npm test`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/logic/merge.ts tests/merge.test.ts
git commit -m "feat: optional per-wave snapshots from resolveMerges (for animation)"
```

---

### Task 2: ドロップのリプレイ計画（dropplan.ts）

**Files:**
- Create: `src/dropplan.ts`
- Test: `tests/dropplan.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

`tests/dropplan.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { planDrop } from "../src/dropplan";
import { EMPTY, Grid } from "../src/logic/board";
import { DEFAULT_CONFIG } from "../src/config";

const cfg = { ...DEFAULT_CONFIG, comboStep: 0.5 };

describe("planDrop", () => {
  it("places the tile and records snapshots for the resulting cascade", () => {
    // 1列、下2つが 2,2。row0 に 2 を落とすと 2+2+2... 連鎖
    const before: Grid = [
      [EMPTY],
      [2],
      [2],
    ];
    const plan = planDrop(before, 0, 0, 2, cfg); // col0 の row0 に 2
    expect(plan.placed[0][0]).toBe(2);
    // before は壊さない
    expect(before[0][0]).toBe(EMPTY);
    // 連鎖が起きるのでスナップショットが1つ以上
    expect(plan.snapshots.length).toBeGreaterThan(0);
    // merges に wave 付き
    expect(plan.merges.every((m) => typeof m.wave === "number")).toBe(true);
  });

  it("produces no snapshots when nothing merges", () => {
    const before: Grid = [
      [EMPTY],
      [4],
    ];
    const plan = planDrop(before, 0, 0, 2, cfg);
    expect(plan.snapshots.length).toBe(0);
    expect(plan.merges.length).toBe(0);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/dropplan.test.ts`
Expected: FAIL（モジュール無し）。

- [ ] **Step 3: 実装**

`src/dropplan.ts`:
```ts
import { cloneGrid, Grid } from "./logic/board";
import { resolveMerges } from "./logic/merge";
import { GameConfig } from "./config";

export interface DropPlan {
  placed: Grid; // タイルを置いた直後（合体前）
  snapshots: Grid[]; // 各wave後の盤面
  merges: { value: number; row: number; col: number; wave: number }[];
}

// before（落下前の盤面）に value を (row,col) へ置いた場合の合体過程を再現する。
// 実ゲーム状態は変更しない（純粋）。
export function planDrop(
  before: Grid,
  col: number,
  row: number,
  value: number,
  cfg: GameConfig
): DropPlan {
  const placed = cloneGrid(before);
  placed[row][col] = value;
  const work = cloneGrid(placed);
  const snapshots: Grid[] = [];
  const res = resolveMerges(work, cfg, [row, col], snapshots);
  return { placed, snapshots, merges: res.merges };
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/dropplan.test.ts`
Expected: PASS（2件）。

- [ ] **Step 5: Commit**

```bash
git add src/dropplan.ts tests/dropplan.test.ts
git commit -m "feat: add deterministic drop replay planner for animation"
```

---

### Task 3: ドロップアニメーター（dropanim.ts）

**Files:**
- Create: `src/dropanim.ts`
- Test: `tests/dropanim.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

`tests/dropanim.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { DropAnimator } from "../src/dropanim";
import { EMPTY, Grid } from "../src/logic/board";

function plan() {
  const placed: Grid = [
    [EMPTY],
    [2],
    [2],
  ];
  const snapshots: Grid[] = [
    [[EMPTY], [EMPTY], [4]],
  ];
  const merges = [{ value: 4, row: 2, col: 0, wave: 0 }];
  return { placed, snapshots, merges };
}

describe("DropAnimator", () => {
  it("is active after start and finishes after enough time", () => {
    const a = new DropAnimator();
    a.start(plan(), 0, 0, 2); // col0, landedRow0, value2
    expect(a.active()).toBe(true);
    for (let i = 0; i < 200; i++) a.update(16);
    expect(a.active()).toBe(false);
  });

  it("reports each wave once as it is shown", () => {
    const a = new DropAnimator();
    a.start(plan(), 0, 0, 2);
    const shown: number[] = [];
    for (let i = 0; i < 200; i++) {
      a.update(16);
      shown.push(...a.takeShownWaves());
    }
    expect(shown).toContain(0);
  });

  it("exposes a grid to draw while active", () => {
    const a = new DropAnimator();
    a.start(plan(), 0, 0, 2);
    a.update(16);
    expect(Array.isArray(a.drawGrid())).toBe(true);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/dropanim.test.ts`
Expected: FAIL（モジュール無し）。

- [ ] **Step 3: 実装**

`src/dropanim.ts`:
```ts
import { Grid, cloneGrid, EMPTY } from "./logic/board";
import { DropPlan } from "./dropplan";

interface Phase {
  type: "fall" | "show";
  grid: Grid;
  dur: number;
  wave: number; // show のとき表示する wave（fall は -1）
  pops: [number, number][]; // ポップさせるセル
}

const FALL_MS_PER_ROW = 36;
const FALL_MIN_MS = 110;
const WAVE_MS = 170;
const LAND_MS = 90;

export class DropAnimator {
  private phases: Phase[] = [];
  private idx = 0;
  private t = 0;
  private col = 0;
  private value = 0;
  private landedRow = 0;
  private shown: number[] = [];

  start(plan: DropPlan, col: number, landedRow: number, value: number): void {
    this.col = col;
    this.landedRow = landedRow;
    this.value = value;
    this.idx = 0;
    this.t = 0;
    this.shown = [];

    // 落下中に見せる盤面（着地セルを空にした placed）
    const fallGrid = cloneGrid(plan.placed);
    fallGrid[landedRow][col] = EMPTY;

    this.phases = [];
    this.phases.push({
      type: "fall",
      grid: fallGrid,
      dur: Math.max(FALL_MIN_MS, landedRow * FALL_MS_PER_ROW),
      wave: -1,
      pops: [],
    });
    this.phases.push({
      type: "show",
      grid: plan.placed,
      dur: LAND_MS,
      wave: -1,
      pops: [[landedRow, col]],
    });
    for (let w = 0; w < plan.snapshots.length; w++) {
      const pops = plan.merges
        .filter((m) => m.wave === w)
        .map((m) => [m.row, m.col] as [number, number]);
      this.phases.push({
        type: "show",
        grid: plan.snapshots[w],
        dur: WAVE_MS,
        wave: w,
        pops,
      });
    }
  }

  active(): boolean {
    return this.idx < this.phases.length;
  }

  update(dtMs: number): void {
    if (!this.active()) return;
    if (this.t === 0 && this.phases[this.idx].wave >= 0) {
      this.shown.push(this.phases[this.idx].wave);
    }
    this.t += dtMs;
    while (this.active() && this.t >= this.phases[this.idx].dur) {
      this.t -= this.phases[this.idx].dur;
      this.idx++;
      if (this.active() && this.phases[this.idx].wave >= 0 && this.t < this.phases[this.idx].dur) {
        // 次フェーズが即座に表示開始される場合に備え、wave 記録は次 update 冒頭で行う
      }
    }
  }

  // 直近の update で新たに表示された wave 群を取り出す（消費）。
  takeShownWaves(): number[] {
    const s = this.shown;
    this.shown = [];
    return s;
  }

  drawGrid(): Grid {
    const p = this.phases[Math.min(this.idx, this.phases.length - 1)];
    return p.grid;
  }

  // ポップ中セルの拡大率（1.0〜1.3）。キーは "r,c"。
  cellScales(): Map<string, number> {
    const map = new Map<string, number>();
    if (!this.active()) return map;
    const p = this.phases[this.idx];
    const k = Math.sin(Math.min(1, this.t / p.dur) * Math.PI); // 0→1→0
    for (const [r, c] of p.pops) map.set(`${r},${c}`, 1 + 0.3 * k);
    return map;
  }

  // 落下中タイル（fall フェーズ）。それ以外は null。
  fallingTile(): { value: number; col: number; rowF: number } | null {
    if (!this.active()) return null;
    const p = this.phases[this.idx];
    if (p.type !== "fall") return null;
    const f = Math.min(1, this.t / p.dur);
    return { value: this.value, col: this.col, rowF: -1 + (this.landedRow + 1) * f };
  }
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/dropanim.test.ts`
Expected: PASS（3件）。

- [ ] **Step 5: Commit**

```bash
git add src/dropanim.ts tests/dropanim.test.ts
git commit -m "feat: add drop/cascade timeline animator"
```

---

### Task 4: renderer をアニメ描画対応にする

**Files:**
- Modify: `src/render/renderer.ts`

- [ ] **Step 1: 盤面タイル描画を関数に切り出し、anim 対応に**

`src/render/renderer.ts`:
- `render` の引数末尾に任意の `anim` を追加:
  ```ts
  export interface AnimView {
    grid: import("../logic/board").Grid;
    scales: Map<string, number>;
    falling: { value: number; col: number; rowF: number } | null;
  }
  ```
  （ファイル冒頭 import に `Grid` を含めてあるので、`AnimView` 内は `Grid` を直接使ってよい。）
- `render(..., displayScore = state.score, anim?: AnimView)` とする。
- タイル描画ループを、`anim ? anim.grid : state.grid` を描くように変更し、各セルに `anim?.scales.get(`${r},${c}`)` があれば、その倍率でタイルを拡大描画する（中心を保ったまま `drawTile` のサイズ/位置を調整）。
- `anim?.falling` があれば、`x = boardX + falling.col*cellSize`、`y = boardY + falling.rowF*cellSize` に落下タイルを1枚描く。

実装（タイル描画部分を置き換え）:
```ts
  // タイル
  const drawGrid = anim ? anim.grid : state.grid;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = drawGrid[r][c];
      if (v === EMPTY) continue;
      const scale = anim?.scales.get(`${r},${c}`) ?? 1;
      const s = cellSize * scale;
      const off = (cellSize - s) / 2;
      drawTile(ctx, v, boardX + c * cellSize + off, boardY + r * cellSize + off, s);
    }
  }
  if (anim?.falling) {
    const f = anim.falling;
    drawTile(ctx, f.value, boardX + f.col * cellSize, boardY + f.rowF * cellSize, cellSize);
  }
```

- [ ] **Step 2: ビルド確認**

Run: `npm run build`
Expected: 型エラー無し（`render` の `anim` は省略可で既存呼び出しに影響なし）。

- [ ] **Step 3: Commit**

```bash
git add src/render/renderer.ts
git commit -m "feat: let renderer draw animated board (override grid, pops, falling tile)"
```

---

### Task 5: 配線（main.ts）＋手動確認

**Files:**
- Modify: `src/main.ts`

- [ ] **Step 1: main.ts を更新**

要件:
- import 追加: `cloneGrid, lowestEmptyRow`(./logic/board), `planDrop`(./dropplan), `DropAnimator`(./dropanim)。
- モジュール変数に `const animator = new DropAnimator();` を追加。
- `pointerdown` のプレイ中ドロップを「アニメ駆動」に変更:
  - アニメ中（`animator.active()`）は新規ドロップ/ホールドを無視（入力ロック）。
  - ドロップ時:
    ```ts
    const before = cloneGrid(game.grid);
    const row = lowestEmptyRow(before, col);
    if (row < 0) return; // 満杯列は無視
    const value = game.supply.current;
    const { event } = dropInColumn(game, col); // 実状態は即更新
    if (event) {
      const dplan = planDrop(before, col, row, value, DEFAULT_CONFIG);
      animator.start(dplan, col, row, value);
      // 演出は wave 表示に同期させるため、ここでは即時発火しない
      pendingEvent = event; // 最高更新などの後処理用に保持
    }
    ```
  - `pendingEvent`（`DropEvent | null`）をモジュール変数に追加。
- ループでアニメを駆動し、表示された wave に合わせて Phase2 演出/音を発火:
  ```ts
  if (animator.active()) {
    animator.update(dt);
    for (const w of animator.takeShownWaves()) {
      if (!pendingEvent) continue;
      for (const m of pendingEvent.merges.filter((mm) => mm.wave === w)) {
        const x = layout.boardX + m.col * layout.cellSize + layout.cellSize / 2;
        const y = layout.boardY + m.row * layout.cellSize + layout.cellSize / 2;
        fx.spawnMerge({ value: m.value, x, y, wave: m.wave });
        playMerge(m.wave);
        if (m.value >= 64) fx.addShake(8);
      }
    }
    if (!animator.active() && pendingEvent) {
      // アニメ完了時にまとめて後処理
      if (pendingEvent.merges.length > 0 && "vibrate" in navigator) {
        navigator.vibrate(pendingEvent.merges.length >= 3 ? 30 : 12);
      }
      if (pendingEvent.newMaxTile && game.maxTile >= 16) {
        fx.spawnCelebrate(`${game.maxTile}!`);
        playCelebrate();
      }
      pendingEvent = null;
      endGameIfOver();
    }
  }
  ```
- 描画で、アニメ中は `anim` を渡す:
  ```ts
  const animView = animator.active()
    ? { grid: animator.drawGrid(), scales: animator.cellScales(), falling: animator.fallingTile() }
    : undefined;
  render(ctx, game, best, layout, WIDTH, HEIGHT, displayScore, animView);
  ```
- `playDrop()` はドロップ確定時（`animator.start` の直後）に鳴らす。
- ゲームオーバー遷移（`endGameIfOver`）は「アニメ完了後」に呼ぶ（上記）。ドロップ直後には呼ばない。

実コードで上記を反映する（既存の pointerdown / loop を置き換え）。

- [ ] **Step 2: ビルド確認**

Run: `npm run build`
Expected: 型エラー無しで `dist/` 生成。

- [ ] **Step 3: 手動確認（ブラウザ）**

Run: `npm run dev`
Expected:
1. 列タップ → タイルが**スーッと落ちて着地**。
2. 合体が**1段ずつ時間差**で起き、合体セルが**ポンと弾む**。
3. 連鎖音の音程が段ごとに上がる。
4. アニメ中は次のタップが効かない（入力ロック）。
5. アニメが終わってからゲームオーバー判定→リザルト。

- [ ] **Step 4: Commit**

```bash
git add src/main.ts
git commit -m "feat: play drop/cascade tween with synced fx and input lock"
```

---

### Task 6: 仕上げ確認

- [ ] **Step 1:** `npm test`（全PASS）
- [ ] **Step 2:** `npm run build`（エラー無し）
- [ ] **Step 3:** `find src tests -name "*.js"`（出力無し）

---

## Self-Review チェック結果

- **Spec coverage:**
  - 落下トゥイーン → Task 3(fallingTile),4,5 ✅
  - 連鎖を時間差で表示 → Task 1(snapshots),2,3(phases),5 ✅
  - 合体ポップ → Task 3(cellScales),4 ✅
  - 演出/音をアニメ同期 → Task 5 ✅
  - 入力ロック → Task 5 ✅
  - ロジック不変（即時解決のまま）→ resolveMerges は snapshots 追加のみ、game.ts 変更なし ✅
- **Placeholder scan:** 無し。Task 4/5 は確定コード片＋要件を提示。
- **Type consistency:** `DropPlan`(dropplan) は `planDrop` 戻り値＝`DropAnimator.start` 引数で一致。`merges` 要素 `{value,row,col,wave}` は Phase 2 と一致。`AnimView`(renderer) は main の `animView` と一致。`snapshots?: Grid[]`(merge) は dropplan 使用で一致。

## 次（A2・別プラン候補）

各タイルに永続IDを与え、重力で詰まる全タイルを実際にスライドさせるフルトゥイーン。
