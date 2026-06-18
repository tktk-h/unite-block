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

  // 指定座標から粒子を弾けさせる（ポップアップ無し）。
  spawnBurst(x: number, y: number, value: number, wave: number): void {
    const color = tileColor(value);
    const n = 6 + Math.min(10, wave * 2);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      const sp = 60 + Math.random() * 80;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: 450, color,
      });
    }
  }

  // value: 合体後の数字, x/y: 合体先座標, wave: 連鎖段
  spawnMerge(m: { value: number; x: number; y: number; wave: number }): void {
    this.spawnBurst(m.x, m.y, m.value, m.wave);
    this.popups.push({
      x: m.x, y: m.y, text: `+${m.value}`, life: 0, max: 700, color: tileColor(m.value),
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
