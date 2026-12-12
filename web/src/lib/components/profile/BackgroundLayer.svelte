<script lang="ts">
  import type { ProfileConfigV1 } from '../../schema/profile';
  import { startParticleCanvas } from '../../engine/effects/canvasParticles';

  interface Props {
    profile: ProfileConfigV1;
    backgroundCss: string;
    washCss: string;
    videoPlaying: boolean;
    videoUrl: string;
    motionAllowed: boolean;
    onVideoRef?: (el: HTMLVideoElement | null) => void;
    onVideoError?: (url: string) => void;
    onVideoBlocked?: () => void;
  }

  let {
    profile,
    backgroundCss,
    washCss,
    videoPlaying,
    videoUrl,
    motionAllowed,
    onVideoRef,
    onVideoError,
    onVideoBlocked
  }: Props = $props();

  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let videoEl = $state<HTMLVideoElement | null>(null);

  $effect(() => {
    onVideoRef?.(videoEl);
  });

  $effect(() => {
    if (!videoEl) return;
    const element = videoEl;
    element.muted = profile.effects.background.videoMuted;
    if (videoPlaying) {
      void element.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'NotAllowedError' && element === videoEl) {
          onVideoBlocked?.();
        }
      });
    } else {
      element.pause();
    }
  });

  $effect(() => {
    if (!canvasEl || !motionAllowed) return;
    return startParticleCanvas(
      canvasEl,
      profile.effects.background.particleEffect,
      profile.theme.fx1,
      profile.theme.fx2,
      profile.effects.background.particleIntensity,
      profile.effects.background.particleSpeed
    );
  });

  const bg = $derived(profile.effects.background);
</script>

<div class="bio-bg-layer" style="background: {backgroundCss};">
  {#if bg.type === 'image' && bg.mediaUrl}
    <img
      src={bg.mediaUrl}
      alt=""
      aria-hidden="true"
      class="bio-bg-media {bg.fit === 'contain' ? 'fit-contain' : 'fit-cover'}"
    />
  {:else if bg.type === 'video' && videoUrl}
    {#key videoUrl}
      {@const source = videoUrl}
      <video
        bind:this={videoEl}
        src={source}
        poster={bg.posterUrl || undefined}
        muted={bg.videoMuted}
        playsinline
        loop
        preload={videoPlaying ? 'metadata' : 'none'}
        aria-hidden="true"
        class="bio-bg-media bio-bg-video {bg.fit === 'contain' ? 'fit-contain' : 'fit-cover'}"
        onerror={() => onVideoError?.(source)}
      ></video>
    {/key}
  {:else if bg.type === 'video' && bg.posterUrl}
    <img
      src={bg.posterUrl}
      alt=""
      aria-hidden="true"
      class="bio-bg-media {bg.fit === 'contain' ? 'fit-contain' : 'fit-cover'}"
    />
  {/if}

  <div class="bio-bg-dim"></div>
  {#if washCss !== 'none'}
    <div class="bio-bg-wash" style="background: {washCss};"></div>
  {/if}
  <div class="bio-bg-filter"></div>
</div>

{#if motionAllowed && bg.particleEffect !== 'none' && bg.particleIntensity > 0}
  <canvas bind:this={canvasEl} class="bio-fx-canvas" aria-hidden="true"></canvas>
{/if}
