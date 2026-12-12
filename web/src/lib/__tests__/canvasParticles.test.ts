import { afterEach, describe, expect, it, vi } from 'vitest';
import schema from '../../../../schema/profile.v1.schema.json';
import { PARTICLE_EFFECTS, normalizeProfile } from '../schema/profile';
import { startParticleCanvas } from '../engine/effects/canvasParticles';

describe('particle settings', () => {
  it('keeps the editor model aligned with profile.v1 and supports existing drafts', () => {
    const properties = schema.properties.effects.properties.background.properties;
    expect(properties.particleEffect.enum).toEqual(PARTICLE_EFFECTS);
    for (const particleEffect of PARTICLE_EFFECTS) {
      const profile = normalizeProfile({ effects: { background: { particleEffect } } });
      expect(profile.effects.background).toMatchObject({ particleEffect, particleSpeed: 1 });
    }
  });

  it('bounds imported density and speed without changing the rest of the background', () => {
    const data = { particleIntensity: 100, particleSpeed: -1, particleEffect: 'invalid', dim: 37 };
    expect(normalizeProfile({ effects: { background: data } }).effects.background).toMatchObject({
      particleIntensity: 2.5, particleSpeed: 0.25, particleEffect: 'none', dim: 37
    });
  });
});

// An explicit clock lets us compare 60 Hz with 120 Hz without a real display.
function harness() {
  const motion = Object.assign(new EventTarget(), { matches: false });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = Object.assign(new EventTarget(), { devicePixelRatio: 2, matchMedia: () => motion });
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  let resize = () => {};
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { queue.set(++id, cb); return id; });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => queue.delete(handle));
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: () => void) { resize = cb; }
    observe() {}
    disconnect() {}
  });

  const ctx = {
    clearRect: vi.fn(), arc: vi.fn(), resetTransform() {}, setTransform() {}, save() {},
    restore() {}, fillRect() {}, beginPath() {}, fill() {}
  };
  const canvas = { width: 0, height: 0, clientWidth: 390, clientHeight: 844, getContext: () => ctx };
  function render(now: number) {
    expect(queue.size).toBe(1);
    const [handle, cb] = [...queue][0];
    queue.delete(handle);
    ctx.arc.mockClear();
    cb(now);
    return ctx.arc.mock.calls[0][1] as number;
  }
  function start(rate = 1) {
    return startParticleCanvas(canvas as unknown as HTMLCanvasElement, 'snow', '#ffffff', '#00ff00', 1, rate);
  }
  return { motion, doc, canvas, ctx, queue, start, render, resize: () => resize() };
}

describe('particle canvas', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses elapsed time and the selected playback rate, not the number of frames', () => {
    const { start, render } = harness();
    let stop = start();
    const y = render(0);
    render(1000 / 60);
    const final = render(1000 / 30);
    stop();
    stop = start();
    render(0);
    for (let i = 1; i < 4; i++) render(i * 1000 / 120);
    expect(render(1000 / 30)).toBeCloseTo(final);
    stop();
    stop = start(2);
    render(0);
    expect(render(1000 / 30) - y).toBeCloseTo(2 * (final - y));
    stop();
  });

  it('resizes with the preview, pauses while hidden, clears on reduced motion and disposes cleanly', () => {
    const { motion, doc, canvas, ctx, queue, start, render, resize } = harness();
    const stop = start();
    expect(canvas.width).toBe(780);
    canvas.clientWidth = 720;
    resize();
    expect(canvas.width).toBe(1440);
    const y = render(0);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(queue.size).toBe(0);
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(render(10000)).toBeCloseTo(y);
    motion.matches = true;
    motion.dispatchEvent(new Event('change'));
    expect(queue.size).toBe(0);
    expect(ctx.clearRect).toHaveBeenLastCalledWith(0, 0, 720, 844);
    motion.matches = false;
    motion.dispatchEvent(new Event('change'));
    expect(queue.size).toBe(1);
    stop();
    resize();
    motion.dispatchEvent(new Event('change'));
    expect(queue.size).toBe(0);
  });
});
