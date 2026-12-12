import { clampParticleSetting, type ParticleEffect } from '../../schema/profile';

type Scene = Exclude<ParticleEffect, 'none'>;
type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const MATRIX_CHARS = '01アイウエオカキクケコBIO<>/*';
const CONFETTI = ['#f43f5e', '#38bdf8', '#f5c451', '#a855f7', '#22c55e'];
const COUNTS: Record<Scene, number> = {
  snow: 55, rain: 110, 'diagonal-rain': 110, stars: 90, embers: 55, fireflies: 42, matrix: 38,
  sakura: 45, bubbles: 35, confetti: 55, geometric: 60, aurora: 0, meteors: 75, bokeh: 24,
  ribbons: 0, ripples: 15, prisms: 24
};

const wrap = (n: number, max: number) => ((n % max) + max) % max;

// Normalized, repeatable starting positions keep a scene recognizable during live edits.
function seed(i: number) {
  const phase = ((i + 1) * 0.618034 % 1) * TAU;
  return {
    u: ((i + 1) * 0.754877666) % 1,
    v: ((i + 1) * 0.569840296) % 1,
    depth: (Math.sin((i + 1) * 82.71) + 1) / 2,
    drift: Math.cos(phase),
    phase,
    x: 0, y: 0
  };
}

function dot(ctx: Ctx, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

// Cache soft highlights once per palette, not once per particle on every frame.
function makeLight(color: string, lens: boolean) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 128;
  const c = sprite.getContext('2d');
  if (c) {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    c.fillStyle = color;
    c.fillRect(0, 0, 128, 128);
    c.globalCompositeOperation = 'destination-in';
    g.addColorStop(0, '#fff');
    if (lens) {
      g.addColorStop(0.6, '#ffffffc0');
      g.addColorStop(0.82, '#ffffffeb');
    }
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  return sprite;
}

function drawBands(ctx: Ctx, w: number, h: number, t: number, amount: number, aurora: boolean, a: string, b: string) {
  const paint = ctx.createLinearGradient(0, 0, w, 0);
  paint.addColorStop(0, a);
  paint.addColorStop(0.6, b);
  paint.addColorStop(1, a);
  ctx.strokeStyle = ctx.fillStyle = paint;
  const layers = aurora ? 32 : Math.round(7 + amount * 7);
  const steps = Math.max(32, Math.min(110, Math.ceil(w / 15)));
  for (let band = 0; band < 2; band++) {
    const phase = band * 2.4 + t * (band ? -0.25 : 0.32);
    for (let i = 0; i < layers; i++) {
      const offset = i / layers;
      ctx.beginPath();
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        const y = aurora
          ? 0.34 + 0.23 * band + 0.17 * Math.sin(u * 6 + phase)
            + 0.044 * Math.sin(17 * u - phase) - 0.44 * offset * (1 + 0.33 * Math.cos(u * 12 + phase))
          : 0.38 + 0.25 * band + 0.15 * Math.sin(6 * u + phase + 1.8 * offset)
            + 0.075 * Math.cos(10 * u - phase) + 0.14 * offset;
        ctx.lineTo(u * w, y * h);
      }
      if (aurora) {
        // Overlapping translucent folds have a bright edge and a long, soft falloff.
        ctx.lineTo(w, -h);
        ctx.lineTo(0, -h);
        ctx.globalAlpha = 0.036 * Math.sin(Math.PI * offset) * (1 - offset) * amount;
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.1 + 0.27 * Math.sin(offset * Math.PI);
        ctx.lineWidth = i === 0 ? 1.5 : 0.8;
        ctx.stroke();
      }
    }
  }
}

function createScene(ctx: Ctx, effect: Scene, a: string, b: string, amount: number) {
  const field: ReturnType<typeof seed>[] = [];
  const lights = ['fireflies', 'embers', 'bokeh'].includes(effect)
    ? [makeLight(a, effect === 'bokeh'), makeLight(b, effect === 'bokeh')] : null;

  return (w: number, h: number, t: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (effect === 'aurora' || effect === 'ribbons') {
      drawBands(ctx, w, h, t, amount, effect === 'aurora', a, b);
      ctx.restore();
      return;
    }
    const density = Math.min(1.25, Math.max(0.35, Math.sqrt(w * h / 1_100_000)));
    const count = Math.min(effect === 'geometric' ? 110 : 300, Math.max(3, Math.round(COUNTS[effect] * amount * density)));
    while (field.length < count) field.push(seed(field.length));
    if (effect === 'matrix') ctx.font = '14px monospace';

    for (let i = 0; i < count; i++) {
      const p = field[i];
      const d = p.depth;
      const phase = p.phase + t * (0.7 + d);
      const color = i % 2 ? b : a;
      const x = p.u * w;
      const y = p.v * h;
      const sway = Math.sin(phase);
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.globalAlpha = 0.3 + d * 0.55;
      ctx.lineWidth = 1;

      switch (effect) {
        case 'snow':
        case 'sakura':
        case 'confetti': {
          const snow = effect === 'snow';
          const speed = (45 + d * 78) * (effect === 'confetti' ? 1.65 : 1);
          const px = wrap(x + p.drift * t * 19 + sway * 14, w + 20) - 10;
          const py = wrap(y + t * speed, h + 20) - 10;
          if (snow) {
            ctx.fillStyle = '#fff';
            dot(ctx, px, py, 1 + d * 3);
            break;
          }
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(phase);
          const size = 4 + 4 * d;
          ctx.scale(size, size * (0.3 + 0.7 * Math.abs(Math.cos(phase * 1.3))));
          if (effect === 'sakura') {
            ctx.beginPath();
            ctx.moveTo(-1, 0);
            ctx.bezierCurveTo(-0.2, -0.9, 1.4, -0.7, 0.7, 0);
            ctx.bezierCurveTo(1.4, 0.6, 0, 0.9, -1, 0);
            ctx.fill();
          } else {
            ctx.fillStyle = CONFETTI[i % CONFETTI.length];
            ctx.fillRect(-0.6, -0.42, 1.2, 0.84);
          }
          ctx.restore();
          break;
        }
        case 'stars':
        case 'meteors': {
          if (effect === 'meteors' && i % 15 === 0) {
            const path = w + 240;
            const progress = wrap(p.u + t * (320 + 330 * d) / path, 1);
            const px = w + 80 - path * progress;
            const py = (p.v - 0.5) * h + progress * h;
            const length = Math.min(180, 0.24 * w) * (0.5 + d * 0.5);
            const dy = length * h / path;
            const tail = ctx.createLinearGradient(px, py, px + length, py - dy);
            tail.addColorStop(0, '#fff');
            tail.addColorStop(0.12, color);
            tail.addColorStop(1, 'transparent');
            ctx.strokeStyle = tail;
            ctx.globalAlpha = 0.85;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + length, py - dy);
            ctx.stroke();
            dot(ctx, px, py, 2);
          } else {
            const px = wrap(x + p.drift * t * 2, w);
            const py = wrap(y + t * (d - 0.5) * 4, h);
            ctx.globalAlpha *= 0.58 + 0.42 * sway;
            dot(ctx, px, py, 0.6 + 1.4 * d);
            if (d > 0.91) {
              ctx.fillRect(px - 4, py - 0.5, 8, 1);
              ctx.fillRect(px - 0.5, py - 4, 1, 8);
            }
          }
          break;
        }
        case 'rain':
        case 'diagonal-rain': {
          const speed = 495 + d * 365;
          const slope = effect === 'rain' ? 0 : 0.32;
          const px = wrap(x - t * speed * slope, w + 20);
          const py = wrap(y + t * speed, h + 32) - 28;
          const length = 11 + 16 * d;
          ctx.globalAlpha = 0.15 + 0.45 * d;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - slope * length, py + length);
          ctx.stroke();
          break;
        }
        case 'fireflies':
        case 'embers':
        case 'bokeh': {
          const lens = effect === 'bokeh';
          const rising = effect === 'embers';
          const r = lens ? (25 + d * 68) * Math.min(1, w / 550) : 6 + d * 11;
          const px = wrap(x + p.drift * t * 9 + sway * 12, w + r * 2) - r;
          const py = wrap(y - t * (rising ? 55 + d * 80 : 6 + 9 * d) + 7 * Math.cos(phase), h + r * 2) - r;
          ctx.globalAlpha *= rising ? Math.min(1, Math.max(0, py / (0.45 * h))) : 0.62 + 0.38 * sway;
          const opacity = ctx.globalAlpha;
          ctx.globalAlpha *= lens ? 0.31 : 0.48;
          if (lights) ctx.drawImage(lights[i % 2], px - r, py - r, r * 2, r * 2);
          if (!lens) {
            ctx.globalAlpha = opacity;
            dot(ctx, px, py, 1.3 + d * 1.65);
          }
          break;
        }
        case 'matrix': {
          const py = wrap(y + t * (120 + d * 175), h + 80);
          const px = Math.floor(x / 16) * 16;
          for (let k = 0; k < 5; k++) {
            ctx.globalAlpha = (0.55 + d * 0.4) * (1 - k / 5) ** 2;
            const index = Math.floor(t * 3 + p.phase + i * 19 + k * 5) % MATRIX_CHARS.length;
            ctx.fillText(MATRIX_CHARS[index], px, py - k * 15);
          }
          break;
        }
        case 'bubbles': {
          const px = wrap(x + 10 * sway + p.drift * t * 8, w + 32) - 16;
          const py = wrap(y - t * (35 + d * 64), h + 32) - 16;
          const r = 4 + 9 * d;
          ctx.globalAlpha *= 0.6;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, TAU);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, py, r * 0.67, 3.65, 4.65);
          ctx.stroke();
          break;
        }
        case 'geometric': {
          p.x = Math.abs(w - wrap(x + 13 * t * p.drift, 2 * w));
          p.y = Math.abs(h - wrap(y + 13 * t * Math.sin(p.phase), 2 * h));
          const reach = 120 * Math.min(1.3, Math.sqrt(density));
          for (let j = 0; j < i; j++) {
            const other = field[j];
            const dist2 = (p.x - other.x) ** 2 + (p.y - other.y) ** 2;
            if (dist2 >= reach ** 2) continue;
            ctx.globalAlpha = 0.32 * (1 - Math.sqrt(dist2) / reach);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          }
          ctx.globalAlpha = 0.55;
          dot(ctx, p.x, p.y, 2.3);
          break;
        }
        case 'ripples': {
          const life = wrap(p.u + t * (0.2 + 0.14 * d), 1);
          const radius = (34 + d * 68) * Math.min(1, w / 520);
          for (let k = 0; k < 3; k++) {
            const progress = life - k * 0.13;
            if (progress <= 0) break;
            ctx.globalAlpha = Math.sin(Math.PI * life) * (0.63 - k * 0.18);
            ctx.beginPath();
            ctx.ellipse(x, y, radius * progress, radius * progress * 0.42, 0, 0, TAU);
            ctx.stroke();
          }
          break;
        }
        case 'prisms': {
          const px = wrap(x + t * p.drift * 11 + sway * 9, w + 48) - 24;
          const py = wrap(y - t * (10 + 16 * d), h + 48) - 24;
          const size = 6 + 14 * d;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(phase * 0.4);
          const facet = Math.cos(phase) * size * 0.5;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(0, -size);
            ctx.lineTo(side * size * 0.68, 0);
            ctx.lineTo(0, size);
            ctx.lineTo(facet, 0);
            ctx.closePath();
            ctx.globalAlpha = 0.24 + 0.15 * side * sway;
            ctx.fill();
            ctx.globalAlpha = 0.55;
            ctx.stroke();
          }
          ctx.restore();
          break;
        }
      }
    }
    ctx.restore();
  };
}

export function startParticleCanvas(
  canvas: HTMLCanvasElement,
  effect: ParticleEffect,
  color1: string,
  color2: string,
  intensity: number,
  speed = 1
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const clear = () => ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.resetTransform();
  clear();
  if (effect === 'none') return () => {};

  // Canvas ignores invalid fill styles, whereas addColorStop would throw for bad imports.
  const safeColor = (value: string, fallback: string) => {
    ctx.fillStyle = fallback;
    ctx.fillStyle = value;
    return ctx.fillStyle as string;
  };
  const paint = createScene(ctx, effect, safeColor(color1, '#a78bfa'), safeColor(color2, '#38bdf8'),
    clampParticleSetting(intensity, 0.2, 2.5));
  const rate = clampParticleSetting(speed, 0.25, 2);
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let visible = true;
  let disposed = false;
  let time = 0;
  let previous: number | undefined;
  let raf: number | undefined;

  function frame(now: number) {
    if (previous !== undefined) time += Math.min(64, now - previous) * rate / 1000;
    previous = now;
    paint(width, height, time);
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (disposed) return;
    if (document.hidden || motion?.matches || !visible || !width || !height) {
      if (raf !== undefined) cancelAnimationFrame(raf);
      raf = previous = undefined;
      if (motion?.matches) ctx?.clearRect(0, 0, width, height);
    } else if (raf === undefined) {
      raf = requestAnimationFrame(frame);
    }
  }

  function resize() {
    if (disposed) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (width && height) {
      // Cap the backing store on large/high-DPI displays without changing CSS coordinates.
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_000_000 / (width * height)));
      const w = Math.max(1, Math.round(width * ratio));
      const h = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx?.setTransform(w / width, 0, 0, h / height, 0, 0);
    }
    sync();
  }

  const sizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  const viewportObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  sizeObserver?.observe(canvas);
  viewportObserver?.observe(canvas);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  motion?.addEventListener?.('change', sync);
  resize();

  return () => {
    disposed = true;
    if (raf !== undefined) cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', sync);
    motion?.removeEventListener?.('change', sync);
    sizeObserver?.disconnect();
    viewportObserver?.disconnect();
    ctx.resetTransform();
    clear();
  };
}
