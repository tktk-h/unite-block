import { DEFAULT_CONFIG } from "./config";
import { createGame, dropInColumn, hold, GameState, DropEvent } from "./logic/game";
import { cloneGrid, lowestEmptyRow } from "./logic/board";
import { computeLayout, render, Layout } from "./render/renderer";
import { canvasPoint, pointToColumn, isHoldTap } from "./input";
import { loadBest, saveBest } from "./storage";
import { createSceneState } from "./scenes";
import { EffectSystem } from "./effects";
import { approach } from "./anim";
import { initAudio, playDrop, playMerge, playCelebrate, playMilestone } from "./audio";
import { planDrop } from "./dropplan";
import { DropAnimator } from "./dropanim";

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
const fx = new EffectSystem();
const animator = new DropAnimator();
let pendingEvent: DropEvent | null = null;
let displayScore = 0;

function startGame() {
  game = createGame(DEFAULT_CONFIG, Math.random);
  layout = computeLayout(game, WIDTH, HEIGHT);
  displayScore = 0;
  pendingEvent = null;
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

function cellCenter(row: number, col: number): { x: number; y: number } {
  return {
    x: layout.boardX + col * layout.cellSize + layout.cellSize / 2,
    y: layout.boardY + row * layout.cellSize + layout.cellSize / 2,
  };
}

const FONT = '"Fredoka", "Hiragino Maru Gothic ProN", system-ui, sans-serif';

function fillBg() {
  const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bg.addColorStop(0, "#fff7ee");
  bg.addColorStop(1, "#ffe7ef");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawTitle() {
  fillBg();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ff6f91";
  ctx.font = `700 46px ${FONT}`;
  ctx.fillText("Chain Pop", WIDTH / 2, 210);
  ctx.fillStyle = "#7a5a66";
  ctx.font = `500 18px ${FONT}`;
  ctx.fillText("同じ数字をくっつけて大きく", WIDTH / 2, 296);
  ctx.fillStyle = "#ff6f91";
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText("タップでスタート", WIDTH / 2, 336);
  ctx.fillStyle = "#b59aa6";
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(`BEST ${best}`, WIDTH / 2, 372);
  ctx.textAlign = "left";
}

function drawResult() {
  ctx.fillStyle = "rgba(40,20,40,0.6)";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText("GAME OVER", WIDTH / 2, 220);
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(`SCORE ${game.score}`, WIDTH / 2, 292);
  ctx.fillStyle = "#ffd24c";
  ctx.fillText(`BEST ${best}`, WIDTH / 2, 332);
  ctx.fillStyle = "#fff";
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText("タップでリトライ", WIDTH / 2, 420);
  ctx.textAlign = "left";
}

canvas.addEventListener("pointerdown", (ev) => {
  initAudio(); // ユーザー操作で音声を有効化
  const p = canvasPoint(canvas, ev);
  if (scenes.scene === "title" || scenes.scene === "result") {
    startGame();
    return;
  }
  if (scenes.scene === "play") {
    if (animator.active()) return; // アニメ中は入力ロック
    if (isHoldTap(p.x, p.y, layout)) {
      hold(game);
      return;
    }
    const col = pointToColumn(p.x, p.y, game, layout);
    if (col === null) return;
    const before = cloneGrid(game.grid);
    const row = lowestEmptyRow(before, col);
    if (row < 0) return; // 満杯列は無視
    const value = game.supply.current;
    const { event } = dropInColumn(game, col); // 実状態は即更新
    if (event) {
      const dplan = planDrop(before, col, row, value, DEFAULT_CONFIG);
      animator.start(dplan, col, row, value);
      playDrop();
      pendingEvent = event; // 演出はアニメの各wave表示に同期して発火
    }
  }
});

let last = performance.now();
function loop(now: number) {
  const dt = Math.min(now - last, 100);
  last = now;

  if (scenes.scene === "title") {
    drawTitle();
    requestAnimationFrame(loop);
    return;
  }

  // アニメ駆動：表示された wave に合わせて演出・音を発火
  if (animator.active()) {
    animator.update(dt);
    for (const w of animator.takeShownWaves()) {
      if (!pendingEvent) continue;
      const waveMerges = pendingEvent.merges.filter((mm) => mm.wave === w);
      for (const m of waveMerges) {
        const c = cellCenter(m.row, m.col);
        fx.spawnMerge({ value: m.value, x: c.x, y: c.y, wave: m.wave });
        fx.spawnRing(c.x, c.y, m.value);
        // 合体に巻き込まれた各タイルの位置からも弾けさせる
        for (const [r, cc] of m.cells) {
          if (r === m.row && cc === m.col) continue; // 合体先は spawnMerge 済み
          const p = cellCenter(r, cc);
          fx.spawnBurst(p.x, p.y, m.value, m.wave);
        }
        playMerge(m.wave);
        const tier = Math.max(0, Math.round(Math.log2(m.value)) - 4); // 32→1...
        if (tier > 0) {
          fx.addShake(6 + Math.min(16, tier * 4));
          fx.addZoom(0.03 + Math.min(0.07, tier * 0.02));
          fx.spawnFlash(0.12 + Math.min(0.3, tier * 0.08));
        }
      }
      // 連鎖（2段目以降）はコンボ演出をエスカレート
      if (w >= 1 && waveMerges.length > 0) {
        fx.spawnComboText(`×${w + 1} CHAIN!`, w);
        fx.spawnFlash(0.12 + 0.06 * w);
        fx.addShake(5 + w * 2);
      }
    }
    if (!animator.active() && pendingEvent) {
      if (pendingEvent.merges.length > 0 && "vibrate" in navigator) {
        navigator.vibrate(pendingEvent.merges.length >= 3 ? [20, 20, 40] : 14);
      }
      if (pendingEvent.newMaxTile && game.maxTile >= 16) {
        fx.spawnCelebrate(`${game.maxTile}!`);
        if (game.maxTile >= 32) {
          fx.spawnConfetti(50);
          fx.spawnFlash(0.5, "#fff0a0");
          fx.addShake(10);
          playMilestone(game.maxTile);
        } else {
          playCelebrate();
        }
      }
      pendingEvent = null;
      endGameIfOver();
    }
  }

  fx.update(dt);
  displayScore = approach(displayScore, game.score, dt, 16);

  const s = fx.shakeOffset();
  const z = fx.zoomScale();
  ctx.save();
  // ズームパンチ（中心基準）＋シェイク
  ctx.translate(WIDTH / 2, HEIGHT / 2);
  ctx.scale(z, z);
  ctx.translate(-WIDTH / 2, -HEIGHT / 2);
  ctx.translate(s.x, s.y);
  const animView = animator.active()
    ? {
        grid: animator.drawGrid(),
        scales: animator.cellScales(),
        falling: animator.fallingTile(),
      }
    : undefined;
  render(ctx, game, best, layout, WIDTH, HEIGHT, displayScore, animView);
  fx.draw(ctx, WIDTH, HEIGHT);
  ctx.restore();

  if (scenes.scene === "result") drawResult();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
