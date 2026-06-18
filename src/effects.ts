import { tileColor } from "./config";

interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number;
}
interface Popup {
  x: number; y: number; text: string; life: number; max: number; color: string;
}
interface Banner {
  text: string; life: number; max: number; size: number; color: string; y: number;
}
interface Ring {
  x: number; y: number; life: number; max: number; color: string;
}

const CONFETTI_COLORS = ["#ff2d95", "#ffd24c", "#7ed3ff", "#a4e86b", "#c79bff", "#ff9f4c"];

export class EffectSystem {
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private banners: Banner[] = [];
  private rings: Ring[] = [];
  private shake = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flash = 0;
  private flashColor = "#ffffff";
  private zoom = 0;

  count(): number {
    return this.particles.length + this.popups.length + this.banners.length + this.rings.length;
  }

  // 指定座標から粒子を弾けさせる（ポップアップ無し）。
  spawnBurst(x: number, y: number, value: number, wave: number): void {
    const color = tileColor(value);
    const n = 10 + Math.min(20, wave * 4);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const sp = 90 + Math.random() * 140;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: 520, color, size: 4 + Math.random() * 3,
      });
    }
  }

  // value: 合体後の数字, x/y: 合体先座標, wave: 連鎖段
  spawnMerge(m: { value: number; x: number; y: number; wave: number }): void {
    this.spawnBurst(m.x, m.y, m.value, m.wave);
    this.popups.push({
      x: m.x, y: m.y, text: `+${m.value}`, life: 0, max: 750, color: tileColor(m.value),
    });
  }

  // 合体地点から広がる光のリング。
  spawnRing(x: number, y: number, value: number): void {
    this.rings.push({ x, y, life: 0, max: 360, color: tileColor(value) });
  }

  // 紙吹雪を上部からドバッと。
  spawnConfetti(n: number): void {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: Math.random() * 350,
        y: -10 - Math.random() * 40,
        vx: (Math.random() * 2 - 1) * 60,
        vy: 60 + Math.random() * 120,
        life: 0, max: 1500,
        color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
        size: 5 + Math.random() * 4,
      });
    }
  }

  // 連鎖コンボの大きな中央テキスト（level が上がるほど派手）。
  spawnComboText(text: string, level: number): void {
    const colors = ["#ff7a59", "#ff2d95", "#ff1744", "#d500f9"];
    this.banners.push({
      text,
      life: 0,
      max: 850,
      size: 34 + Math.min(28, level * 8),
      color: colors[Math.min(colors.length - 1, level - 1)],
      y: 190,
    });
  }

  // 大台到達などの祝福バナー。
  spawnCelebrate(text: string): void {
    this.banners.push({ text, life: 0, max: 1200, size: 44, color: "#ff2d95", y: 130 });
  }

  addShake(mag: number): void {
    this.shake = Math.max(this.shake, mag);
  }
  shakeOffset(): { x: number; y: number; mag: number } {
    return { x: this.shakeX, y: this.shakeY, mag: this.shake };
  }

  spawnFlash(intensity: number, color = "#ffffff"): void {
    this.flash = Math.max(this.flash, intensity);
    this.flashColor = color;
  }
  flashValue(): number {
    return this.flash;
  }

  addZoom(amount: number): void {
    this.zoom = Math.max(this.zoom, amount);
  }
  zoomScale(): number {
    return 1 + this.zoom;
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    for (const p of this.particles) {
      p.life += dtMs;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 360 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);

    for (const p of this.popups) {
      p.life += dtMs;
      p.y -= 36 * dt;
    }
    this.popups = this.popups.filter((p) => p.life < p.max);

    for (const b of this.banners) b.life += dtMs;
    this.banners = this.banners.filter((b) => b.life < b.max);

    for (const r of this.rings) r.life += dtMs;
    this.rings = this.rings.filter((r) => r.life < r.max);

    this.shake = Math.max(0, this.shake - 50 * dt);
    this.shakeX = (Math.random() * 2 - 1) * this.shake;
    this.shakeY = (Math.random() * 2 - 1) * this.shake;

    this.flash = Math.max(0, this.flash - dtMs * 0.004);
    if (this.flash < 0.01) this.flash = 0;

    this.zoom = Math.max(0, this.zoom - dtMs * 0.0006);
    if (this.zoom < 0.001) this.zoom = 0;
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    // リング
    for (const r of this.rings) {
      const k = r.life / r.max;
      const radius = 8 + k * 70;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 粒子
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // +点数
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const p of this.popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
      ctx.fillStyle = "#3a2b1a";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // 全画面フラッシュ
    if (this.flash > 0) {
      ctx.globalAlpha = Math.min(0.6, this.flash);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }

    // バナー / コンボテキスト（フラッシュの上に）
    for (const b of this.banners) {
      const k = b.life / b.max;
      const pop = b.life < 120 ? b.life / 120 : 1; // 出現時にポップ
      const alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = b.color;
      ctx.font = `bold ${Math.round(b.size * (0.7 + 0.3 * pop))}px sans-serif`;
      ctx.fillText(b.text, width / 2, b.y);
    }
    ctx.globalAlpha = 1;
  }
}
