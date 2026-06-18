import { DEFAULT_CONFIG } from "./config";
import { createGame, tapCell, GameState } from "./logic/game";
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
  ctx.font = "20px sans-serif";
  ctx.fillStyle = "#333";
  ctx.fillText("同じ色をまとめて消そう", WIDTH / 2, 300);
  ctx.fillText("タップでスタート", WIDTH / 2, 336);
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
  ctx.fillText(game.cleared ? "全消し！" : "GAME OVER", WIDTH / 2, 210);
  ctx.font = "24px sans-serif";
  ctx.fillText(`SCORE ${game.score}`, WIDTH / 2, 280);
  ctx.fillText(`BEST ${best}`, WIDTH / 2, 320);
  ctx.font = "20px sans-serif";
  ctx.fillText("タップでリトライ", WIDTH / 2, 410);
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
      // event は消したセル・獲得点・倍率・全消し情報を含む。Phase 2 の演出で購読する。
      const { event } = tapCell(game, cell.row, cell.col);
      void event;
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
