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
