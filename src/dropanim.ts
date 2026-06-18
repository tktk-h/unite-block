import { Grid, cloneGrid, EMPTY } from "./logic/board";
import { DropPlan } from "./dropplan";

interface Phase {
  type: "fall" | "show";
  grid: Grid;
  dur: number;
  wave: number; // show のとき表示する wave（fall / land は -1）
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
  private reportedIdx = -1;

  start(plan: DropPlan, col: number, landedRow: number, value: number): void {
    this.col = col;
    this.landedRow = landedRow;
    this.value = value;
    this.idx = 0;
    this.t = 0;
    this.shown = [];
    this.reportedIdx = -1;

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
    this.t += dtMs;
    while (this.active() && this.t >= this.phases[this.idx].dur) {
      this.t -= this.phases[this.idx].dur;
      this.idx++;
    }
    // 入った（または通過した）フェーズの wave を一度だけ報告する
    const upto = this.active() ? this.idx : this.phases.length - 1;
    for (let i = this.reportedIdx + 1; i <= upto; i++) {
      if (this.phases[i].wave >= 0) this.shown.push(this.phases[i].wave);
    }
    this.reportedIdx = upto;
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
    for (const [r, c] of p.pops) map.set(`${r},${c}`, 1 + 0.55 * k);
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
