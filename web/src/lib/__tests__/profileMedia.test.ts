import { describe, expect, it } from 'vitest';
import { chooseBackgroundVideo } from '../engine/profileMedia';
import { normalizeProfile } from '../schema/profile';

const sources = { mediaUrl: '/hd.mp4', mobileVideoUrl: '/mobile.mp4' };
describe('responsive media and profile normalization', () => {
  it('does not request a source until the rendered container has a width', () => {
    expect(chooseBackgroundVideo(sources, null, new Set())).toBe('');
    expect(chooseBackgroundVideo(sources, 0, new Set())).toBe('');
  });

  it('selects by container width and falls back without cycling failed sources', () => {
    expect(chooseBackgroundVideo(sources, 600, new Set())).toBe('/mobile.mp4');
    expect(chooseBackgroundVideo(sources, 601, new Set())).toBe('/hd.mp4');
    expect(chooseBackgroundVideo(sources, 390, new Set(['/mobile.mp4']))).toBe('/hd.mp4');
    expect(chooseBackgroundVideo(sources, 390, new Set(['/mobile.mp4', '/hd.mp4']))).toBe('');
    expect(chooseBackgroundVideo({ mediaUrl: '/hd.mp4' }, 390, new Set())).toBe('/hd.mp4');
  });

  it('preserves legacy styling and ignores invalid optional values', () => {
    expect(normalizeProfile({ links: { linkStyle: 'cards' } }).links.mobileLinkStyle).toBe('inherit');
    expect(normalizeProfile({ links: { mobileLinkStyle: 'bad-value' } }).links.mobileLinkStyle).toBe('inherit');
    expect(normalizeProfile({ links: { mobileLinkStyle: 'icons' } }).links.mobileLinkStyle).toBe('icons');
    expect(normalizeProfile({ effects: { background: { mobileVideoUrl: false } } }).effects.background.mobileVideoUrl).toBe('');
  });
});
