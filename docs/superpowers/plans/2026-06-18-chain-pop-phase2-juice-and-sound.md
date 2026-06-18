# Chain Pop — Phase 2: Juice & Sound Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ドロップ＆マージのコアに「ドーパミン演出（合体ポップ・パーティクル・`+点数`・連鎖コンボ・画面シェイク・最高更新の祝福・ハプティクス・スコアカウントアップ）＋ Web Audio 合成の効果音（連鎖で音程が上がるラダー）」を、**ロジックを変えずにイベント購読の別レイヤー**として足す。

**Architecture:** `dropInColumn` が返す `DropEvent`（着地・合体位置・獲得点・連鎖wave・最高更新）を、新設の **effects レイヤー**（時間ベースのアニメ）と **audio レイヤー**（Web Audio 合成音）が購読する。`main.ts` のループを毎フレーム dt 駆動にして、effects を更新・描画し、盤面シェイクとスコアのカウントアップを反映する。ロジック層は「合体イベントに wave 番号を付与する」最小の情報追加のみ（挙動は不変）。

**Tech Stack:** TypeScript + Vite + Vitest + Canvas + Web Audio API（合成・音声ファイル無し）。

**Note:** Canvas/時間/音は単体テストが難しいため、**純粋な補助関数（音程計算・エフェクトの寿命/更新・スコア補間）をTDD**し、見た目はブラウザ手動確認で検証する。`npm test` を各ロジックタスクのゲート、`npm run build` を最終ゲートにする。

---

## File Structure

- `src/audio.ts` — 新規。Web Audio 合成。純関数 `mergeFrequency(wave)` ＋ `playMerge/playCelebrate/playDrop`（遅延 AudioContext）。
- `src/effects.ts` — 新規。`EffectSystem`（パーティクル・`+点数`ポップ・コンボ表示・シェイク・祝福バナー）。純粋な `update(dt)` と寿命管理。
- `src/anim.ts` — 新規。純関数 `approach(current, target, dt, speed)`（スコアのカウントアップ補間）。
- `src/logic/merge.ts` — 変更。合体イベントに `wave` を付与（情報追加のみ）。
- `src/logic/game.ts` — 変更（型のみ）。`DropEvent.merges` の要素型に `wave` を含める。
- `src/render/renderer.ts` — 変更。`render` に表示スコア（カウントアップ用）を渡せるようにする。
- `src/main.ts` — 変更。dt 駆動ループ、effects/audio 配線、シェイク適用、ハプティクス、スコア補間。

---

### Task 1: 合体イベントに wave を付与（merge.ts）

**Files:**
- Modify: `src/logic/merge.ts`, `tests/merge.test.ts`

- [ ] **Step 1: 失敗するテストを追記**

`tests/merge.test.ts` の `describe("resolveMerges", ...)` 内に追加:
```ts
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
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/merge.test.ts`
Expected: FAIL（`m.wave` が undefined）。

- [ ] **Step 3: `MergeResult` の型と push に wave を追加**

`src/logic/merge.ts`:
- `MergeResult.merges` の要素型を `{ value: number; row: number; col: number; wave: number }` に変更。
- ループ内の `merges.push({ value: newValue, row: target[0], col: target[1] });` を
  `merges.push({ value: newValue, row: target[0], col: target[1], wave });` に変更。

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/merge.test.ts`
Expected: PASS（全件）。

- [ ] **Step 5: `DropEvent` の型を合わせる（game.ts）**

`src/logic/game.ts` の `DropEvent.merges` の型を
`{ value: number; row: number; col: number; wave: number }[]` に変更（実体は result.merges をそのまま渡しているので挙動変更なし）。

- [ ] **Step 6: 型チェック＋全テスト**

Run: `npx tsc --noEmit && npm test`
Expected: 型エラー無し、全テスト PASS。

- [ ] **Step 7: Commit**

```bash
git add src/logic/merge.ts src/logic/game.ts tests/merge.test.ts
git commit -m "feat: tag merge events with cascade wave for FX"
```

---

### Task 2: スコア補間（anim.ts）

**Files:**
- Create: `src/anim.ts`
- Test: `tests/anim.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

`tests/anim.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { approach } from "../src/anim";

describe("approach", () => {
  it("moves current toward target proportionally to dt and speed", () => {
    // 速度8/秒、dt=1秒で残差の (8*1)→クランプで target 到達
    expect(approach(0, 100, 1000, 8)).toBe(100);
  });

  it("moves partway for a small dt and never overshoots", () => {
    const v = approach(0, 100, 100, 8); // 0.1秒 * 8 = 0.8 の割合
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThanOrEqual(100);
  });

  it("returns target exactly when already close", () => {
    expect(approach(99.999, 100, 16, 8)).toBe(100);
  });
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/anim.test.ts`
Expected: FAIL（モジュール無し）。

- [ ] **Step 3: `src/anim.ts` を書く**

```ts
// current を target へ、dt(ms) と speed(/秒) に応じて指数的に近づける。
// 残差が 0.5 未満になったら target にスナップ（カウントアップ完了）。
export function approach(
  current: number,
  target: number,
  dtMs: number,
  speed: number
): number {
  const t = Math.min(1, (speed * dtMs) / 1000);
  const next = current + (target - current) * t;
  return Math.abs(target - next) < 0.5 ? target : next;
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/anim.test.ts`
Expected: PASS（3件）。

- [ ] **Step 5: Commit**

```bash
git add src/anim.ts tests/anim.test.ts
git commit -m "feat: add score count-up interpolation helper"
```

---

### Task 3: Web Audio 効果音（audio.ts）

純関数 `mergeFrequency` のみ TDD。再生は手動確認。

**Files:**
- Create: `src/audio.ts`
- Test: `tests/audio.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

`tests/audio.test.ts`:
```ts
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
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/audio.test.ts`
Expected: FAIL（モジュール無し）。

- [ ] **Step 3: `src/audio.ts` を書く**

```ts
// 連鎖 wave ごとに半音ずつ上がる音程（メジャースケール上行）。
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12]; // 全音階の半音オフセット
const BASE_FREQ = 330; // E4 付近

export function mergeFrequency(wave: number): number {
  const octave = Math.floor(wave / SCALE.length);
  const semis = SCALE[wave % SCALE.length] + octave * 12;
  return BASE_FREQ * Math.pow(2, semis / 12);
}

let ctx: AudioContext | null = null;
let enabled = true;

// ユーザー操作内で呼ぶ（自動再生制限の解除）。
export function initAudio(): void {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  } catch {
    enabled = false;
  }
}

function blip(freq: number, durationMs: number, type: OscillatorType, gain: number): void {
  if (!enabled) return;
  if (!ctx) initAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + durationMs / 1000);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + durationMs / 1000);
}

export function playDrop(): void {
  blip(180, 70, "sine", 0.12);
}

export function playMerge(wave: number): void {
  blip(mergeFrequency(wave), 140, "triangle", 0.18);
}

export function playCelebrate(): void {
  // 簡単なアルペジオ
  [0, 4, 7, 12].forEach((semi, i) => {
    setTimeout(() => blip(BASE_FREQ * Math.pow(2, semi / 12), 220, "triangle", 0.2), i * 70);
  });
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/audio.test.ts`
Expected: PASS（2件）。

- [ ] **Step 5: Commit**

```bash
git add src/audio.ts tests/audio.test.ts
git commit -m "feat: add Web Audio synth sfx (cascade pitch ladder)"
```

---

### Task 4: エフェクトシステム（effects.ts）

純粋な更新・寿命管理を TDD し、描画は手動確認。

**Files:**
- Create: `src/effects.ts`
- Test: `tests/effects.test.ts`

- [ ] **Step 1: 失敗するテストを書く**

`tests/effects.test.ts`:
```ts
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
});
```

- [ ] **Step 2: テスト失敗を確認**

Run: `npx vitest run tests/effects.test.ts`
Expected: FAIL（モジュール無し）。

- [ ] **Step 3: `src/effects.ts` を書く**

```ts
import { tileColor } from "./config";

interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number; color: string;
}
interface Popup {
  x: number; y: number; text: string; life: number; max: number; color: string;
}
interface Banner {
  text: string; life: number; max: number;
}

export class EffectSystem {
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private banners: Banner[] = [];
  private shake = 0;
  private shakeX = 0;
  private shakeY = 0;

  count(): number {
    return this.particles.length + this.popups.length + this.banners.length;
  }

  // value: 合体後の数字, x/y: 画面座標, wave: 連鎖段
  spawnMerge(m: { value: number; x: number; y: number; wave: number }): void {
    const color = tileColor(m.value);
    const n = 6 + Math.min(10, m.wave * 2);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      const sp = 60 + Math.random() * 80;
      this.particles.push({
        x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: 450, color,
      });
    }
    this.popups.push({
      x: m.x, y: m.y, text: `+${m.value}`, life: 0, max: 700, color,
    });
  }

  spawnCelebrate(text: string): void {
    this.banners.push({ text, life: 0, max: 1100 });
  }

  addShake(mag: number): void {
    this.shake = Math.max(this.shake, mag);
  }

  shakeOffset(): { x: number; y: number; mag: number } {
    return { x: this.shakeX, y: this.shakeY, mag: this.shake };
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    for (const p of this.particles) {
      p.life += dtMs;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt; // 重力
    }
    this.particles = this.particles.filter((p) => p.life < p.max);

    for (const p of this.popups) {
      p.life += dtMs;
      p.y -= 30 * dt;
    }
    this.popups = this.popups.filter((p) => p.life < p.max);

    for (const b of this.banners) b.life += dtMs;
    this.banners = this.banners.filter((b) => b.life < b.max);

    this.shake = Math.max(0, this.shake - 40 * dt);
    this.shakeX = (Math.random() * 2 - 1) * this.shake;
    this.shakeY = (Math.random() * 2 - 1) * this.shake;
  }

  draw(ctx: CanvasRenderingContext2D, width: number): void {
    for (const p of this.particles) {
      const alpha = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const p of this.popups) {
      const alpha = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = "#3a2b1a";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    for (const b of this.banners) {
      const alpha = b.life < b.max * 0.7 ? 1 : 1 - (b.life - b.max * 0.7) / (b.max * 0.3);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = "#ff2d95";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText(b.text, width / 2, 120);
    }
    ctx.globalAlpha = 1;
  }
}
```

- [ ] **Step 4: テスト成功を確認**

Run: `npx vitest run tests/effects.test.ts`
Expected: PASS（2件）。

- [ ] **Step 5: Commit**

```bash
git add src/effects.ts tests/effects.test.ts
git commit -m "feat: add effect system (particles, score popups, shake, banner)"
```

---

### Task 5: renderer に表示スコアを渡せるようにする

**Files:**
- Modify: `src/render/renderer.ts`

- [ ] **Step 1: `render` のシグネチャに表示スコアを追加**

`src/render/renderer.ts` の `render` 関数を、表示用スコア（カウントアップ値）を受け取る形にする。HUD の `SCORE` 描画で `state.score` の代わりに `displayScore` を四捨五入して使う。

- 関数シグネチャを
  ```ts
  export function render(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    best: number,
    layout: Layout,
    width: number,
    height: number,
    displayScore: number = state.score
  ): void {
  ```
  に変更。
- HUD のスコア行を
  ```ts
  ctx.fillText(`SCORE ${Math.round(displayScore)}`, 14, 12);
  ```
  に変更。

- [ ] **Step 2: ビルド確認**

Run: `npm run build`
Expected: 型エラー無し（既存呼び出しは引数省略で従来通り）。

- [ ] **Step 3: Commit**

```bash
git add src/render/renderer.ts
git commit -m "feat: let renderer show an animated display score"
```

---

### Task 6: 配線（main.ts）＋手動確認

**Files:**
- Modify: `src/main.ts`

- [ ] **Step 1: main.ts を更新**

要件:
- import 追加: `EffectSystem`(effects), `approach`(anim), `initAudio/playDrop/playMerge/playCelebrate`(audio)。
- `const fx = new EffectSystem();` と `let displayScore = 0;` をモジュール変数に追加。
- `startGame()` で `displayScore = 0;`。
- `pointerdown` の最初（どのシーンでも）で `initAudio();`（ユーザー操作で AudioContext 解除）。
- プレイ中のドロップ処理を、`event` を購読して演出する形に:
  ```ts
  const { event } = dropInColumn(game, col);
  if (event) {
    playDrop();
    for (const m of event.merges) {
      const x = layout.boardX + m.col * layout.cellSize + layout.cellSize / 2;
      const y = layout.boardY + m.row * layout.cellSize + layout.cellSize / 2;
      fx.spawnMerge({ value: m.value, x, y, wave: m.wave });
      playMerge(m.wave);
      if (m.value >= 64) fx.addShake(8);
    }
    if (event.merges.length > 0 && "vibrate" in navigator) {
      navigator.vibrate(event.merges.length >= 3 ? 30 : 12);
    }
    if (event.newMaxTile && game.maxTile >= 16) {
      fx.spawnCelebrate(`${game.maxTile}!`);
      playCelebrate();
    }
  }
  endGameIfOver();
  ```
- ループを dt 駆動にし、effects 更新・スコア補間・シェイク適用・effects 描画を行う:
  ```ts
  let last = performance.now();
  function loop(now: number) {
    const dt = Math.min(now - last, 100);
    last = now;

    if (scenes.scene === "title") {
      drawTitle();
    } else {
      fx.update(dt);
      displayScore = approach(displayScore, game.score, dt, 12);
      const s = fx.shakeOffset();
      ctx.save();
      ctx.translate(s.x, s.y);
      render(ctx, game, best, layout, WIDTH, HEIGHT, displayScore);
      fx.draw(ctx, WIDTH);
      ctx.restore();
      if (scenes.scene === "result") drawResult();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  ```
  （既存の `loop()`/`requestAnimationFrame(loop)` を置き換える。）

実際のコードでこれらを反映する。`drawResult`/`drawTitle`/`startGame`/`endGameIfOver` は既存のものを流用。

- [ ] **Step 2: ビルド確認**

Run: `npm run build`
Expected: 型エラー無しで `dist/` 生成。

- [ ] **Step 3: 手動確認（ブラウザ）**

Run: `npm run dev`
Expected:
1. タップで開始（このタップで音が有効化）。
2. 列に落として合体すると、合体地点でパーティクルが弾け、`+点数`が舞い上がり、効果音が鳴る。
3. 連鎖が進むほど効果音の音程が上がる。
4. 大きい数字（64以上）を作ると画面が軽く揺れる。
5. 最高タイル更新（16以上）で祝福バナー＋アルペジオ。
6. スコアがカウントアップしながら増える。
7. 端末でバイブが効く（対応時）。

- [ ] **Step 4: Commit**

```bash
git add src/main.ts
git commit -m "feat: wire juice and sound into the game loop"
```

---

### Task 7: 仕上げ確認

- [ ] **Step 1: 全テスト緑**

Run: `npm test`
Expected: 全スイート PASS。

- [ ] **Step 2: 型チェック付きビルド**

Run: `npm run build`
Expected: エラー無し。

- [ ] **Step 3: stray .js が無いこと**

Run: `find src tests -name "*.js"`
Expected: 何も出力されない。

---

## Self-Review チェック結果

- **Spec coverage（設計書 4章 ドーパミン演出）:**
  - 合体ポップ＋パーティクル → Task 4,6 ✅
  - `+点数` ポップ → Task 4,6 ✅
  - 連鎖コンボの音程ラダー → Task 1(wave),3(mergeFrequency),6 ✅
  - 画面シェイク → Task 4(addShake/shakeOffset),6 ✅
  - 最高タイル更新の祝福 → Task 4(spawnCelebrate),6 ✅
  - ハプティクス → Task 6（navigator.vibrate）✅
  - スコアカウントアップ → Task 2(approach),5,6 ✅
  - **見送り（対象外）:** BGM作り込み、進化アートの本格化、ランキング/収益化。
- **Placeholder scan:** 無し（Task 6 は要件＋確定コード片を提示。実装時にそのまま反映）。
- **Type consistency:** `DropEvent.merges` 要素は `{value,row,col,wave}`（Task 1）で effects.spawnMerge / audio.playMerge / main の参照と一致。`EffectSystem`(effects), `approach`(anim), `mergeFrequency/initAudio/playMerge/...`(audio) のシグネチャは各タスク定義と Task 6 呼び出しで一致。`render` の `displayScore` 省略可（Task 5）。

## 次フェーズ候補（別プラン）

タイル落下のトゥイーン（実際に滑り落ちる動き）、進化テーマの装飾強化、BGM、ランキング（Game Center）、収益化（リワード広告で復活）。
