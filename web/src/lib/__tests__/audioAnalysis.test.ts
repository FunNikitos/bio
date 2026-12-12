import { afterEach, describe, expect, it, vi } from 'vitest';
import { BAND_COUNT, frequencyBands, observeAudio, waveEnvelope } from '../engine/effects/audioAnalysis';

describe('audio visualization', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('distinguishes low and high frequencies and does not invent activity in silence', () => {
    const bins = new Uint8Array(1024);
    expect(frequencyBands(bins, 48000)).toEqual(Array(BAND_COUNT).fill(0));
    bins[1] = 255;
    bins[500] = 128;
    const bands = frequencyBands(bins, 48000);
    expect(bands[0]).toBe(1);
    expect(bands.at(-1)).toBeCloseTo(128 / 255);
    expect(bands.filter(Boolean)).toHaveLength(2);
  });

  it('computes a bounded envelope from actual samples in each window', () => {
    const samples = new Float32Array(2 * BAND_COUNT);
    samples[0] = 0.1;
    samples[1] = -0.1;
    samples[samples.length - 1] = -1;
    const levels = waveEnvelope(samples);
    expect(levels[0]).toBeCloseTo(0.3);
    expect(levels[1]).toBe(0);
    expect(levels.at(-1)).toBe(1);
  });

  it('never captures remote tracks or reroutes playback, even when local capture fails', () => {
    const origin = 'https://bio.example';
    vi.stubGlobal('location', { origin });
    vi.stubGlobal('window', { AudioContext: vi.fn() });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const captureStream = vi.fn(() => { throw new Error('Unsupported codec'); });
    const pause = vi.fn();
    const media = { currentSrc: 'https://other.example/song.mp3', captureStream, pause };
    const audio = media as unknown as HTMLAudioElement;
    observeAudio(audio, vi.fn())();
    expect(captureStream).not.toHaveBeenCalled();
    media.currentSrc = origin + '/uploads/test-tone.wav';
    observeAudio(audio, vi.fn())();
    expect(captureStream).toHaveBeenCalledOnce();
    expect(window.AudioContext).not.toHaveBeenCalled();
    expect(pause).not.toHaveBeenCalled();
  });
});
