import { describe, expect, it } from 'vitest';
import schema from '../../../../schema/profile.v1.schema.json';
import { buildCardSurfaceStyle } from '../engine/themeCss';
import { computeTiltAngles } from '../engine/effects/tilt';
import { createDefaultProfile, type CardSurfacePattern } from '../schema/profile';

describe('card finishes', () => {
  it('renders all seven finishes distinctly, respecting zero opacity or transparent styles', () => {
    const profile = createDefaultProfile();
    profile.layout.cardStyle = 'classic';
    const patterns: CardSurfacePattern[] = ['solid', 'gradient', 'grid', 'dots', 'glow', 'mesh', 'aurora'];
    const styles = new Set<string>();
    for (const pattern of patterns) {
      profile.layout.cardSurfacePattern = pattern;
      profile.layout.cardOpacity = 72;
      styles.add(buildCardSurfaceStyle(profile));
      profile.layout.cardOpacity = 0;
      expect(buildCardSurfaceStyle(profile)).toBe('transparent');
    }
    expect(styles.size).toBe(patterns.length);
    profile.layout.cardOpacity = 84;
    profile.layout.cardStyle = 'transparent';
    expect(buildCardSurfaceStyle(profile)).toBe('transparent');
  });

  it('keeps new title and biography treatments valid in exported profiles', () => {
    const { usernameEffect, bioEffect } = schema.properties.effects.properties;
    for (const treatment of ['chrome', 'marker']) {
      expect(usernameEffect.enum).toContain(treatment);
      expect(bioEffect.enum).toContain(treatment);
    }
  });

  it('bounds tilt outside a small preview and keeps the center level', () => {
    const rect = { left: 450, top: 50, width: 390, height: 844 };
    const corner = computeTiltAngles(450, 50, rect, 8);
    expect(computeTiltAngles(-1200, -50, rect, 8)).toEqual(corner);
    expect(computeTiltAngles(645, 472, rect, 8)).toEqual({ rx: 0, ry: 0 });
  });
});
