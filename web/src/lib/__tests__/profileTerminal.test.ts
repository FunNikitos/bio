import { describe, expect, it } from 'vitest';
import { terminalCommands, terminalPrompt, terminalResponse, terminalTypingDelay } from '../engine/profileTerminal';
import { createDefaultProfile } from '../schema/profile';

describe('profile terminal', () => {
  it('accepts only local profile queries, including the localized labels', () => {
    const profile = createDefaultProfile();
    const query = (cmd: string) => terminalResponse(cmd, profile, 41, 5);
    for (const { name, label } of terminalCommands) {
      expect(query(name)).toEqual(query('  ' + label.toUpperCase() + '  '));
    }
    expect(query('whoami')).toEqual(query('about'));
    expect(query('clear')).toBeNull();
    expect(query('stats')).toEqual(['Просмотры: 41', 'Лайки: 5']);
    expect(query('stats; clear')?.[0]).toContain('не найдена');
    expect(query('https://example.org/')?.[0]).toContain('не найдена');
  });

  it('does not expose hidden fields or bypass click and confirmation controls', () => {
    const profile = createDefaultProfile();
    profile.layout.terminalMode.promptName = '  ';
    Object.assign(profile.identity, { showUsername: false, username: 'secret', showUid: false });
    expect(terminalPrompt(profile)).toBe('guest@bio:~$');
    expect(terminalResponse('about', profile, 0, 0)?.join(' ')).not.toMatch(/secret|UID/);
    profile.links.items[0].visible = false;
    profile.links.items[2].is18Plus = true;
    expect(terminalResponse('socials', profile, 0, 0)).toEqual(['Discord · копировать', 'Telegram · 18+']);
    profile.layout.cornerWidgets.views = 'hidden';
    expect(terminalResponse('stats', profile, 30, 11)?.join(' ')).not.toMatch(/30|11/);
    profile.layout.cornerWidgets.views = 'inline';
    profile.analytics.showViewsBadge = false;
    expect(terminalResponse('stats', profile, 30, 11)?.join(' ')).not.toMatch(/30/);
  });

  it('supports disabling typing and bounds the animation speed', () => {
    expect(terminalTypingDelay(0)).toBe(0);
    expect(terminalTypingDelay(10)).toBeLessThan(terminalTypingDelay(1));
    expect(terminalTypingDelay(999)).toBe(terminalTypingDelay(10));
    expect(terminalTypingDelay(NaN)).toBe(terminalTypingDelay(6));
  });
});
