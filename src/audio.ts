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
  blip(mergeFrequency(wave), 140, "triangle", 0.18);
}

export function playCelebrate(): void {
  // 簡単なアルペジオ
  [0, 4, 7, 12].forEach((semi, i) => {
    setTimeout(() => blip(BASE_FREQ * Math.pow(2, semi / 12), 220, "triangle", 0.2), i * 70);
  });
}
