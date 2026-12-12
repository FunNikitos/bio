export const BAND_COUNT = 18;

export interface AudioFrame {
  spectrum: number[];
  waveform: number[];
  pulse: number;
}

// A logarithmic scale keeps the bottom octaves visible without losing the high end.
export function frequencyBands(bins: Uint8Array, sampleRate: number): number[] {
  const hzPerBin = sampleRate / (2 * bins.length);
  const ceiling = Math.min(16_000, sampleRate / 2);
  let start = 1; // skip DC
  return Array.from({ length: BAND_COUNT }, (_, i) => {
    const hz = 40 * (ceiling / 40) ** ((i + 1) / BAND_COUNT);
    const end = Math.min(bins.length, Math.max(start + 1, Math.round(hz / hzPerBin)));
    let peak = 0;
    for (; start < end; start++) peak = Math.max(peak, bins[start]);
    return peak / 255;
  });
}

// RMS of consecutive windows from the current PCM frame, not a decorative time loop.
export function waveEnvelope(samples: Float32Array): number[] {
  return Array.from({ length: BAND_COUNT }, (_, i) => {
    const start = Math.floor(samples.length * i / BAND_COUNT);
    const end = Math.floor(samples.length * (i + 1) / BAND_COUNT);
    let sum = 0;
    for (let j = start; j < end; j++) sum += samples[j] ** 2;
    return Math.min(1, Math.sqrt(sum / Math.max(1, end - start)) * 3);
  });
}

type CaptureAudio = HTMLAudioElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

/**
 * Analyse a copy of local playback. Never reroute the player's output through
 * createMediaElementSource: a cross-origin song later in a playlist could go silent.
 * The native media element remains the only audio output, even on failure.
 */
export function observeAudio(audio: CaptureAudio, onFrame: (frame: AudioFrame) => void): () => void {
  let raf = 0;
  let tap: MediaStream | undefined;
  let context: AudioContext | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let closed = false;

  function stop() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    source?.disconnect();
    tap?.getTracks().forEach(track => track.stop());
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }

  try {
    const capture = audio.captureStream ?? audio.mozCaptureStream;
    if (!capture || !window.AudioContext || !audio.currentSrc || new URL(audio.currentSrc).origin !== location.origin) {
      return () => {};
    }
    tap = capture.call(audio);
    if (!tap.getAudioTracks().length) {
      stop();
      return stop;
    }
    context = new AudioContext();
    const ctx = context;
    source = ctx.createMediaStreamSource(tap);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.minDecibels = -85;
    analyser.maxDecibels = -16;
    analyser.smoothingTimeConstant = 0.62;
    source.connect(analyser);
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const samples = new Float32Array(analyser.fftSize);
    let last = -Infinity;
    let bassAverage = 0;
    let pulse = 0;

    function frame(time: number) {
      if (closed) return;
      raf = requestAnimationFrame(frame);
      if (time - last < 40 || ctx.state !== 'running') return;
      last = time;
      analyser.getByteFrequencyData(bins);
      analyser.getFloatTimeDomainData(samples);
      const spectrum = frequencyBands(bins, ctx.sampleRate);
      const bass = (spectrum[0] + spectrum[1] + spectrum[2] + spectrum[3]) / 4;
      // Track onsets relative to the song's own bass level; decay between hits.
      bassAverage += (bass - bassAverage) * 0.12;
      pulse = Math.max(pulse * 0.68, Math.min(1, (bass - bassAverage) * 5));
      onFrame({ spectrum, waveform: waveEnvelope(samples), pulse });
    }

    if (ctx.state === 'running') raf = requestAnimationFrame(frame);
    else void ctx.resume().then(() => { if (!closed) raf = requestAnimationFrame(frame); }).catch(stop);
  } catch {
    // Capture isn't available on every browser or for every protected audio format.
    stop();
  }
  return stop;
}
