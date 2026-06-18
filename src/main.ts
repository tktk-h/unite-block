import { DEFAULT_CONFIG } from "./config";
import { createGame, dropInColumn, hold, GameState } from "./logic/game";
import { computeLayout, render, Layout } from "./render/renderer";
import { canvasPoint, pointToColumn, isHoldTap } from "./input";
import { loadBest, saveBest } from "./storage";
import { createSceneState } from "./scenes";
import { EffectSystem } from "./effects";
import { approach } from "./anim";
import { initAudio, playDrop, playMerge, playCelebrate } from "./audio";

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
let displayScore = 0;

function startGame() {
  game = createGame(DEFAULT_CONFIG, Math.random);
  layout = computeLayout(game, WIDTH, HEIGHT);
  displayScore = 0;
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
  initAudio(); // ユーザー操作で音声を有効化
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
    }
  }
});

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
