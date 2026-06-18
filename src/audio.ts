// 連鎖 wave ごとに上がる音程（メジャースケール上行）。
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
  // 連鎖が進むほど明るく・分厚く（音程ラダー＋倍音）
  const f = mergeFrequency(wave);
  const gain = 0.18 + Math.min(0.18, wave * 0.03);
  blip(f, 150, "triangle", gain);
  if (wave >= 2) blip(f * 2, 120, "sine", 0.06 + wave * 0.01); // 上の倍音
}

export function playCelebrate(): void {
  // 簡単なアルペジオ
  [0, 4, 7, 12].forEach((semi, i) => {
    setTimeout(() => blip(BASE_FREQ * Math.pow(2, semi / 12), 220, "triangle", 0.2), i * 70);
  });
}

// 大台到達の豪華なコード（同時発音＋上行アルペジオ）。
export function playMilestone(value: number): void {
  const tier = Math.max(0, Math.round(Math.log2(value)) - 4); // 16→0, 32→1, ...
  // メジャーコードを一斉に
  [0, 4, 7, 12].forEach((semi) =>
    blip(BASE_FREQ * Math.pow(2, semi / 12), 600, "triangle", 0.16)
  );
  // 上行アルペジオでキラキラ感（tier が高いほど長く）
  const notes = [12, 16, 19, 24, 28, 31];
  for (let i = 0; i <= Math.min(notes.length - 1, 3 + tier); i++) {
    setTimeout(
      () => blip(BASE_FREQ * Math.pow(2, notes[i] / 12), 220, "sine", 0.14),
      i * 60
    );
  }
}
