import { findPlatform } from '../schema/icons';
import type { ProfileConfigV1 } from '../schema/profile';

export const terminalCommands = [
  { name: 'help', label: 'Справка' },
  { name: 'about', label: 'Профиль' },
  { name: 'socials', label: 'Ссылки' },
  { name: 'stats', label: 'Статистика' },
  { name: 'clear', label: 'Очистить' }
] as const;

export function terminalPrompt({ identity, layout }: ProfileConfigV1): string {
  const name = layout.terminalMode.promptName?.trim() || (identity.showUsername && identity.username) || 'guest';
  return `${name}@bio:~$`;
}

// Only exact, local profile queries. Values are rendered as text, never HTML or executable input.
export function terminalResponse(raw: string, profile: ProfileConfigV1, views: number, likes: number): string[] | null {
  const { identity, analytics, layout } = profile;
  const cmd = raw.trim().toLowerCase();
  const command = terminalCommands.find(c => cmd === c.name || cmd === c.label.toLowerCase())?.name;
  switch (command ?? cmd) {
    case 'clear':
      return null;
    case 'help':
      return [
        ...terminalCommands.map(({ name, label }) => `${name} — ${label}`),
        '↑ ↓ — история. Можно ввести команду по-русски.'
      ];
    case 'about':
    case 'whoami':
      return [
        [
          identity.displayName,
          identity.showUsername && identity.username && `@${identity.username}`,
          identity.showUid && `UID #${identity.uid}`
        ].filter(Boolean).join(' · ') || 'Профиль',
        identity.bio,
        identity.location,
        identity.tags.map(tag => `#${tag}`).join(' ')
      ].filter(Boolean);
    case 'socials':
    case 'links': {
      const active = profile.links.items.filter(link => link.visible);
      return active.length
        ? active.map(link => {
            const label = link.label || findPlatform(link.platform).label;
            const action = link.mode === 'copy' ? 'копировать' : link.is18Plus ? '18+' : link.url;
            return `${label} · ${action}`;
          })
        : ['Ссылок пока нет.'];
    }
    case 'stats': {
      if (layout.cornerWidgets.views === 'hidden') return ['Статистика скрыта.'];
      return [
        analytics.showViewsBadge ? `Просмотры: ${views}` : 'Просмотры скрыты',
        analytics.enableLikes ? `Лайки: ${likes}` : 'Лайки отключены'
      ];
    }
    default:
      return ['Команда не найдена. Введите help или выберите команду ниже.'];
  }
}

export function terminalTypingDelay(speed: number): number {
  // Milliseconds per character. Zero explicitly opts out; invalid imports use the default.
  if (speed === 0) return 0;
  const bounded = Number.isFinite(speed) ? Math.min(10, Math.max(1, speed)) : 6;
  return 200 - 17 * bounded;
}
