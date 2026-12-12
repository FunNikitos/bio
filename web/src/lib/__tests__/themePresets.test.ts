import { describe, expect, it } from 'vitest';
import { SKIN_PRESETS } from '../schema/presets';
import { createDefaultProfile } from '../schema/profile';
import { computeProfileStyle } from '../engine/themeCss';

const skin = (id: string) => SKIN_PRESETS.find((s) => s.id === id)!;

describe('appearance-only gallery', () => {
  it('keeps content, media, playback and privacy separate from all looks', () => {
    const owner = createDefaultProfile();
    owner.avatar.url = '/uploads/test-avatar.png';
    owner.audio.tracks = [{ id: 'test-tone', title: 'Synthetic tone', artist: '', url: '/uploads/test-tone.wav', coverUrl: '', lrcText: '' }];
    Object.assign(owner.effects.background, { type: 'video', mediaUrl: '/uploads/test-wide.mp4', mobileVideoUrl: '/uploads/test-narrow.mp4', posterUrl: '/uploads/test-poster.png' });
    owner.meta.passcode = 'private-test';
    owner.analytics.trackViews = false;
    owner.audio.enabled = false;
    owner.audio.autoplayOnEnter = false;
    owner.audio.showCornerVolume = false;
    owner.effects.splash.text = 'My opening text';
    owner.effects.splash.subtitle = 'One of a kind';
    owner.effects.background.videoMuted = false;
    owner.layout.sectionMode.scrollHint = 'My stories';
    owner.layout.terminalMode.promptName = 'myname';
    owner.avatar.bannerUrl = '/my-banner.webp';
    owner.avatar.decoration = 'custom';
    owner.avatar.customDecorationUrl = '/handmade.webp';
    owner.theme.customFontUrl = '/custom.woff2';
    owner.theme.customFontName = 'My Font';
    owner.links.mobileLinkStyle = 'minimal';
    const original = structuredClone(owner);
    for (const preset of SKIN_PRESETS) {
      const next = preset.apply(owner);
      expect(owner).toEqual(original);
      expect(next.theme.presetId).toBe(preset.id);
      for (const key of ['meta', 'analytics', 'identity', 'blocks'] as const) {
        expect(next[key]).toEqual(original[key]);
      }
      expect(next.links.items).toEqual(original.links.items);
      expect(next.links.mobileLinkStyle).toBe('minimal');
      expect(next.badges.items).toEqual(original.badges.items);
      expect(next.avatar).toMatchObject({
        url: original.avatar.url, bannerUrl: '/my-banner.webp', objectY: original.avatar.objectY,
        decoration: 'custom', customDecorationUrl: '/handmade.webp'
      });
      expect(next.theme).toMatchObject({ customFontUrl: '/custom.woff2', customFontName: 'My Font' });
      expect(next.layout.sectionMode.scrollHint).toBe('My stories');
      expect(next.layout.terminalMode.promptName).toBe('myname');
      expect(next.effects.splash).toMatchObject({ text: 'My opening text', subtitle: 'One of a kind' });
      expect(next.effects.background).toMatchObject({
        type: 'video', mediaUrl: '/uploads/test-wide.mp4', mobileVideoUrl: '/uploads/test-narrow.mp4',
        posterUrl: '/uploads/test-poster.png', videoMuted: false
      });
      expect(next.audio).toMatchObject({
        enabled: false, autoplayOnEnter: false, showCornerVolume: false, defaultVolume: original.audio.defaultVolume,
        syncVideoWithAudio: original.audio.syncVideoWithAudio, tracks: original.audio.tracks
      });
    }
  });

  it('keeps photo backgrounds and does not reveal hidden widgets', () => {
    const photo = createDefaultProfile();
    photo.effects.background.type = 'image';
    photo.effects.background.mediaUrl = '/photo.webp';
    photo.layout.cornerWidgets = { audio: 'hidden', views: 'hidden' };
    for (const preset of SKIN_PRESETS) {
      const result = preset.apply(photo);
      expect(result.effects.background).toMatchObject({ type: 'image', mediaUrl: '/photo.webp' });
      expect(result.layout.cornerWidgets).toEqual(photo.layout.cornerWidgets);
    }
  });

  it('applies each new geometry and typography without carrying over the previous skin', () => {
    const base = createDefaultProfile();
    const previous = skin('cardless-rain').apply(base);
    previous.layout.cardWidth = 899;
    previous.theme.usernameSize = 96;
    previous.layout.tiltEnabled = true;
    const cases = [
      ['paper-studio', 'compact', 'Georgia', 'none'],
      ['glacier-code', 'bento', 'JetBrains Mono', 'prisms'],
      ['velvet-radio', 'float', 'Playfair Display', 'bokeh'],
      ['tidal-atlas', 'classic', 'Space Grotesk', 'ripples']
    ];
    expect(new Set(SKIN_PRESETS.map(s => s.id)).size).toBe(SKIN_PRESETS.length);
    for (const [id, layout, font, particle] of cases) {
      const result = skin(id).apply(previous);
      expect(result.layout.cardLayout).toBe(layout);
      expect(result.layout.pageMode).toBe(id === 'tidal-atlas' ? 'sections' : 'card');
      expect(result.theme.usernameFontFamily).toBe(font);
      expect(result.effects.background.particleEffect).toBe(particle);
      expect(result.layout.tiltEnabled).toBe(false);
      expect(computeProfileStyle(result)).toEqual(computeProfileStyle(skin(id).apply(base)));
    }
  });

  it('uses the new renderer features in the two showcase looks', () => {
    const base = createDefaultProfile();
    const silver = skin('silver-current').apply(base);
    expect(silver.layout).toMatchObject({ pageMode: 'card', cardLayout: 'cinematic-split', cardSurfacePattern: 'mesh', borderAnimated: 'single-line' });
    expect(silver.effects.usernameEffect).toBe('chrome');
    const signal = skin('signal-desk').apply(silver);
    expect(signal.layout).toMatchObject({ pageMode: 'terminal', terminalMode: { theme: 'amber', typingSpeed: 8 } });
    expect(signal.effects.usernameEffect).toBe('marker');
    expect(signal.identity).toEqual(base.identity);
    expect(signal.links.items).toEqual(base.links.items);
  });

});
