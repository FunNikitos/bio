<script lang="ts">
  import { tick } from 'svelte';
  import { BAND_COUNT, observeAudio } from '../../engine/effects/audioAnalysis';
  import type { AudioTrack, ProfileConfigV1 } from '../../schema/profile';
  import { activeLrcIndex, parseLrc } from '../../engine/effects/lrcParser';

  interface Props {
    profile: ProfileConfigV1;
    entered: boolean;
    videoEl: HTMLVideoElement | null;
    volume?: number;
    muted?: boolean;
    spectrum?: number[];
    motionPaused?: boolean;
  }

  let {
    profile, entered, videoEl, motionPaused = false, volume = $bindable(0.6), muted = $bindable(false), spectrum = $bindable([])
  }: Props = $props();

  let audioEl = $state<HTMLAudioElement | null>(null);
  let trackIdx = $state(0);
  let playing = $state(false);
  let reducedMotion = $state(false);
  let currentTime = $state(0);
  let duration = $state(0);
  let waveform = $state.raw<number[]>([]);
  let pulse = $state(0);
  let pageHidden = $state(false);
  let failed = $state(false);
  let requestedAutoplay = false;
  const baseline = Array<number>(BAND_COUNT).fill(0);
  const position = $derived(duration > 0 ? Math.min(1, currentTime / duration) : 0);

  const tracks = $derived(profile.audio.tracks);
  const currentTrack: AudioTrack | null = $derived(tracks[trackIdx] ?? tracks[0] ?? null);
  const lrcLines = $derived(currentTrack?.lrcText ? parseLrc(currentTrack.lrcText) : []);
  const activeLyric = $derived(activeLrcIndex(lrcLines, currentTime));

  const showWave = $derived(profile.audio.visualizer === 'waveform');
  const showBars = $derived(profile.audio.visualizer === 'bars' ||
    (profile.audio.visualizer === 'ring' && !profile.avatar.visible));
  const levels = $derived(showWave ? waveform : spectrum);

  $effect(() => {
    volume = Math.min(1, Math.max(0.05, profile.audio.defaultVolume / 100));
  });

  $effect(() => {
    if (!audioEl) return;
    audioEl.muted = muted;
    audioEl.volume = muted ? 0 : volume;
  });

  $effect(() => {
    if (!entered || !profile.audio.enabled || !profile.audio.autoplayOnEnter || !audioEl) {
      requestedAutoplay = false;
      return;
    }
    // Changing the selected track must not retrigger shuffle or resume a paused playlist.
    if (requestedAutoplay || !currentTrack?.url) return;
    requestedAutoplay = true;
    if (profile.audio.shuffle && tracks.length > 1) {
      trackIdx = Math.floor(Math.random() * tracks.length);
      void tick().then(() => play());
    } else {
      play();
    }
  });

  $effect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedMotion = preference.matches;
      pageHidden = document.hidden;
    };
    update();
    preference.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      preference.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  });

  $effect(() => {
    const el = audioEl;
    if (!el || !entered || !playing || muted || !volume || pageHidden || reducedMotion || motionPaused || !currentTrack?.url) return;
    if (profile.audio.visualizer === 'off' && !profile.audio.beatShake) return;
    const stop = observeAudio(el, frame => {
      spectrum = frame.spectrum;
      waveform = frame.waveform;
      pulse = frame.pulse;
    });
    return () => {
      stop();
      spectrum = [];
      waveform = [];
      pulse = 0;
    };
  });

  function play(sync = false) {
    const el = audioEl;
    if (!el || !currentTrack?.url) return;
    failed = false;
    void el.play().then(() => {
      if (sync && profile.audio.syncVideoWithAudio && videoEl && Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
        videoEl.currentTime = el.currentTime % videoEl.duration;
      }
    }).catch(() => {
      // Autoplay may require a gesture. A native media error is reported separately.
      if (el === audioEl && el.error) failed = true;
    });
  }

  function togglePlay() {
    if (!audioEl) return;
    if (audioEl.paused) play(true);
    else audioEl.pause();
  }

  async function stepTrack(delta: number, resume = playing) {
    if (tracks.length <= 1) return;
    trackIdx = (trackIdx + delta + tracks.length) % tracks.length;
    currentTime = duration = 0;
    failed = false;
    await tick();
    if (resume) play();
  }

  function seekTo(val: string) {
    if (!audioEl || !Number.isFinite(duration) || duration <= 0) return;
    const nextTime = (Number(val) / 1000) * duration;
    audioEl.currentTime = nextTime;
    currentTime = nextTime;
    if (profile.audio.syncVideoWithAudio && videoEl && Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
      videoEl.currentTime = nextTime % videoEl.duration;
    }
  }

  function fmt(sec: number): string {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
</script>

{#if profile.audio.enabled && currentTrack}
  <audio
    bind:this={audioEl}
    src={currentTrack.url || undefined}
    loop={tracks.length === 1}
    preload={entered ? 'metadata' : 'none'}
    onplaying={() => { playing = true; failed = false; }}
    onpause={() => { playing = false; }}
    onemptied={() => { playing = false; currentTime = duration = 0; failed = false; }}
    onerror={() => { playing = false; failed = true; }}
    ontimeupdate={() => { if (audioEl) currentTime = audioEl.currentTime; }}
    ondurationchange={() => { if (audioEl) duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0; }}
    onended={() => { if (tracks.length > 1) void stepTrack(1, true); }}
  ></audio>

  {#if profile.audio.playerStyle !== 'hidden'}
    {#if profile.audio.playerStyle === 'volume-only'}
      <div class="audio-pill">
        <button type="button" class="icon-btn" onclick={() => { muted = !muted; }} aria-label={muted ? 'Включить звук' : 'Выключить звук'}>
          {muted ? '🔇' : '🔊'}
        </button>
        <button type="button" class="icon-btn" onclick={togglePlay} aria-label={playing ? 'Пауза' : 'Играть'}>
          {playing ? '⏸' : '▶'}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.02"
          value={muted ? 0 : volume}
          aria-label="Громкость"
          oninput={(e) => { volume = Number((e.target as HTMLInputElement).value); muted = volume === 0; }}
        />
      </div>
    {:else}
      <div
        class="audio-card"
        class:is-beat={profile.audio.beatShake && !reducedMotion && !motionPaused}
        style:--pulse={profile.audio.beatShake ? pulse : 0}
      >
        <div class="audio-row-main">
          {#if currentTrack.coverUrl}
            <img src={currentTrack.coverUrl} alt={currentTrack.title} class="audio-cover" />
          {:else}
            <div class="audio-cover fallback">♪</div>
          {/if}
          <div class="audio-right">
            <div class="audio-head">
              <span class="audio-title">{currentTrack.title}</span>
              {#if currentTrack.artist}
                <span class="audio-artist">· {currentTrack.artist}</span>
              {/if}
            </div>
            <div class="audio-seek-row">
              <span>{fmt(currentTime)}</span>
              <input
                type="range"
                min="0"
                max="1000"
                value={Math.round(position * 1000)}
                disabled={!duration}
                aria-valuetext={fmt(currentTime) + ' / ' + fmt(duration)}
                aria-label="Позиция трека"
                oninput={(e) => seekTo((e.target as HTMLInputElement).value)}
              />
              <span>{fmt(duration)}</span>
              <div class="audio-controls">
                <button type="button" class="ctrl-btn" aria-label="Предыдущий трек" onclick={() => stepTrack(-1)} disabled={tracks.length <= 1}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h3v16H4zm16 0L8 12l12 8z" /></svg>
                </button>
                <button type="button" class="ctrl-btn play-main" aria-label={playing ? 'Пауза' : 'Воспроизвести'} onclick={togglePlay} disabled={!currentTrack.url}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing ? 'M5 4h5v16H5zm9 0h5v16h-5z' : 'M6 3l15 9-15 9z'} /></svg>
                </button>
                <button type="button" class="ctrl-btn" aria-label="Следующий трек" onclick={() => stepTrack(1)} disabled={tracks.length <= 1}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 4h3v16h-3zM4 4l12 8-12 8z" /></svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {#if failed || !currentTrack.url}
          <div class="audio-notice" role="status">{failed ? 'Не удалось воспроизвести трек' : 'У трека нет ссылки на аудио'}</div>
        {:else if showBars || showWave}
          <div class={showWave ? 'viz-wave' : 'viz-bars'} aria-hidden="true">
            {#each levels.length ? levels : baseline as level, i}
              <span
                class:passed={i < position * BAND_COUNT}
                style:height={(12 + Math.round(88 * level)) + '%'}
              ></span>
            {/each}
          </div>
        {/if}

        {#if profile.audio.showLyrics && lrcLines.length > 0}
          <div class="lyrics-box">
            {#each lrcLines as line, idx}
              <p class:active={idx === activeLyric}>{line.text}</p>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
{/if}

<style>
  .audio-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--bio-card-color) 78%, rgba(0, 0, 0, 0.4));
    backdrop-filter: blur(16px);
    border: 1px solid color-mix(in srgb, var(--bio-text) 16%, transparent);
  }
  .audio-pill input[type="range"] { width: 72px; accent-color: var(--bio-accent); }
  .icon-btn {
    border: none;
    background: transparent;
    cursor: pointer;
    padding: 2px 4px;
  }

  .audio-card {
    width: 100%;
    padding: 14px 16px;
    border-radius: var(--bio-card-radius, 20px);
    background: color-mix(in srgb, var(--bio-card-color) 24%, rgba(27, 27, 27, 0.2));
    backdrop-filter: blur(var(--bio-card-blur, 10px));
    -webkit-backdrop-filter: blur(var(--bio-card-blur, 10px));
    border: var(--bio-border-w, 1px) solid var(--bio-border-color, rgba(255, 255, 255, 0.08));
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .audio-card.is-beat {
    transform: scale(calc(1 + var(--pulse, 0) * 0.014));
    transition: transform 55ms ease-out;
  }
  .audio-notice { font-size: 0.8rem; color: var(--bio-text-muted); }
  .viz-bars, .viz-wave {
    display: flex;
    align-items: flex-end;
    gap: clamp(2px, 0.65cqw, 5px);
    height: 28px;
    pointer-events: none;
  }
  .viz-wave { align-items: center; }
  .viz-bars span, .viz-wave span {
    flex: 1;
    border-radius: 999px;
    background: linear-gradient(to top, var(--bio-fx1), var(--bio-fx2));
    transition: height 60ms linear;
  }
  .viz-wave span { background: color-mix(in srgb, var(--bio-text) 35%, transparent); }
  .viz-wave span.passed {
    background: var(--bio-accent);
    box-shadow: 0 0 8px color-mix(in srgb, var(--bio-accent) 30%, transparent);
  }
  .audio-row-main {
    display: flex;
    align-items: center;
    gap: 13px;
  }
  .audio-cover {
    width: 62px;
    height: 62px;
    border-radius: max(8px, calc(var(--bio-card-radius, 20px) - 10px));
    object-fit: cover;
    flex: none;
  }
  .audio-cover.fallback {
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--bio-accent) 26%, transparent);
    font-weight: 700;
    font-size: 1.3rem;
  }
  .audio-right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
  .audio-head { display: flex; align-items: baseline; gap: 6px; min-width: 0; text-align: left; }
  .audio-title {
    font-size: 1.05rem;
    font-weight: 500;
    color: var(--bio-slot-trackTitle, var(--bio-text));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .audio-artist {
    font-size: 0.82rem;
    color: var(--bio-text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .audio-controls { display: flex; align-items: center; gap: 4px; flex: none; }
  .ctrl-btn {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: none;
    background: transparent;
    color: color-mix(in srgb, var(--bio-text) 60%, transparent);
    cursor: pointer;
    display: grid;
    place-items: center;
    font-size: 0.9rem;
    padding: 0;
  }
  .ctrl-btn svg { width: 15px; height: 15px; fill: currentColor; }
  .ctrl-btn:hover:not(:disabled), .ctrl-btn:focus-visible { color: var(--bio-accent); }
  .ctrl-btn:disabled { opacity: 0.35; cursor: default; }
  .ctrl-btn.play-main {
    width: 32px;
    height: 32px;
    background: color-mix(in srgb, var(--bio-text) 14%, transparent);
    color: var(--bio-text);
  }
  .audio-seek-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.74rem;
    color: var(--bio-text-muted);
    font-variant-numeric: tabular-nums;
    min-width: 0;
  }
  .audio-seek-row input[type="range"] {
    flex: 1;
    min-width: 0;
    width: 100%;
    accent-color: var(--bio-accent);
  }
  @container bio-profile (max-width: 480px) {
    .audio-card { padding: 12px; }
    .audio-row-main { gap: 10px; }
    .audio-cover { width: 52px; height: 52px; }
    .audio-seek-row { gap: 5px; font-size: 0.7rem; }
    .ctrl-btn { width: 22px; height: 22px; font-size: 0.8rem; }
    .ctrl-btn.play-main { width: 28px; height: 28px; font-size: 0.96rem; }
  }
  .lyrics-box {
    max-height: 76px;
    overflow-y: auto;
    font-size: 0.78rem;
    color: var(--bio-text-subtle);
    border-top: 1px solid color-mix(in srgb, var(--bio-text) 10%, transparent);
    padding-top: 6px;
    text-align: center;
  }
  .lyrics-box p { margin: 2px 0; transition: color 0.15s ease; }
  .lyrics-box p.active { color: var(--bio-accent); font-weight: 600; }

  @media (prefers-reduced-motion: reduce) {
    .audio-card.is-beat { transform: none; }
    .audio-card, .viz-wave span, .viz-bars span, .lyrics-box p { transition: none; }
  }
</style>
