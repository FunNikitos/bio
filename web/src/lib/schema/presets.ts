import { createDefaultProfile, type ProfileConfigV1 } from './profile';

export interface ThemePreset {
  id: string;
  name: string;
  subtitle: string;
  sourceHint: string;
  apply: (current: ProfileConfigV1) => ProfileConfigV1;
}

export const COLOR_SWATCHES = [
  '#ffffff',
  '#000000',
  '#8b5cf6',
  '#1d9bf0',
  '#ec4899',
  '#ef4444',
  '#f97316',
  '#f5c451',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
  '#64748b'
];

export const GRADIENT_PRESETS = [
  { id: 'midnight', name: 'Midnight', color1: '#07070c', color2: '#1a1033', angle: 145 },
  { id: 'deep-sea', name: 'Deep sea', color1: '#040b18', color2: '#0c3b5e', angle: 160 },
  { id: 'ember', name: 'Ember', color1: '#120608', color2: '#5c1218', angle: 135 },
  { id: 'violet', name: 'Violet', color1: '#0f071a', color2: '#4c1d95', angle: 140 },
  { id: 'forest', name: 'Forest', color1: '#05140c', color2: '#0e3a24', angle: 155 },
  { id: 'dawn', name: 'Dawn', color1: '#1a101b', color2: '#6b274b', angle: 130 },
  { id: 'neon', name: 'Neon', color1: '#090418', color2: '#112a46', angle: 120 },
  { id: 'ice', name: 'Ice', color1: '#091522', color2: '#1e3a5f', angle: 170 }
];

export const BUILTIN_FONTS = [
  { id: 'Onest', label: 'Onest (Modern Sans)', stack: '"Onest", system-ui, -apple-system, sans-serif', category: 'Sans' },
  { id: 'Inter', label: 'Inter / System Sans', stack: '"Inter", system-ui, -apple-system, sans-serif', category: 'Sans' },
  { id: 'Space Grotesk', label: 'Space Grotesk', stack: '"Space Grotesk", "Segoe UI", system-ui, sans-serif', category: 'Sans' },
  { id: 'Rajdhani', label: 'Rajdhani (Tech)', stack: '"Rajdhani", "Segoe UI", sans-serif', category: 'Gaming' },
  { id: 'Orbitron', label: 'Orbitron (Sci-Fi)', stack: '"Orbitron", "Segoe UI", sans-serif', category: 'Gaming' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono', stack: '"JetBrains Mono", Consolas, monospace', category: 'Mono' },
  { id: 'Playfair Display', label: 'Playfair / Editorial Serif', stack: '"Playfair Display", Georgia, "Times New Roman", serif', category: 'Serif' },
  { id: 'Silkscreen', label: 'Pixel / Retro Mono', stack: '"Silkscreen", "Courier New", monospace', category: 'Pixel' },
  { id: 'Georgia', label: 'Classic Editorial Serif', stack: 'Georgia, "Times New Roman", serif', category: 'Serif' }
];

export function resolveFontStack(fontId: string, customFontName?: string): string {
  if (fontId === 'custom' && customFontName) {
    return `"${customFontName}", system-ui, sans-serif`;
  }
  return BUILTIN_FONTS.find((f) => f.id === fontId)?.stack ?? `"${fontId}", system-ui, sans-serif`;
}

// A look is composed on a neutral profile, never on top of the last look's
// incidental defaults. applyAppearance() then merges it with the owner's data.
const skinTemplates: ThemePreset[] = [
  {
    id: 'silver-current',
    name: 'Silver Current',
    subtitle: 'Кинематографичная карточка с холодным металлом и анимированной рамкой',
    sourceHint: 'bio / Cinematic',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout, pageMode: 'card', cardLayout: 'cinematic-split', cardStyle: 'frosted',
        cardSurfacePattern: 'mesh', cardWidth: 620, cardRadius: 24, cardBlur: 14, cardOpacity: 84,
        borderWidth: 1, borderStyle: 'subtle', borderAnimated: 'single-line', tiltEnabled: false,
        entranceAnimation: 'fade', elementsStagger: 'building-blocks',
        cornerWidgets: { views: 'inline', audio: 'inline' }
      },
      avatar: { ...p.avatar, size: 96, shape: 'rounded', decoration: 'none', frameStyle: 'thin' },
      theme: {
        ...p.theme, presetId: 'silver-current', accent: '#a4e1f4', text: '#edf5fe',
        background: '#0e1722', cardColor: '#182736', gradientColor: '#294457', iconColor: '#baedfc',
        fx1: '#95e5f6', fx2: '#bcc8f4', fontFamily: 'Inter', usernameFontFamily: 'Space Grotesk',
        usernameSize: 44, usernameWeight: 700, letterSpacing: -0.035
      },
      effects: {
        ...p.effects, usernameEffect: 'chrome', effectColor1: '#eaf5ff', effectColor2: '#7fa7cd', extraNameGlow: false,
        cursor: { ...p.effects.cursor, trail: 'none' },
        background: {
          ...p.effects.background, type: 'linear', color1: '#06101c', color2: '#29495d', gradientAngle: 145,
          filter: 'grain', particleEffect: 'ribbons', particleSpeed: 0.4, particleIntensity: 0.65,
          dim: 12, washStrength: 0
        }
      },
      links: { ...p.links, linkStyle: 'outline', iconStyle: 'plain', glowIcons: false, monochromeIcons: true },
      badges: { ...p.badges, glow: false }
    })
  },
  {
    id: 'signal-desk',
    name: 'Signal Desk',
    subtitle: 'Тёплый терминал с крупными командами и ссылками',
    sourceHint: 'bio / Terminal',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout, pageMode: 'terminal', cardLayout: 'classic', cardStyle: 'outlined',
        cardWidth: 780, cardRadius: 18, borderStyle: 'solid', entranceAnimation: 'fade',
        elementsStagger: 'none', tiltEnabled: false, terminalMode: { ...p.layout.terminalMode, theme: 'amber', typingSpeed: 8 },
        cornerWidgets: { views: 'inline', audio: 'detached' }
      },
      avatar: { ...p.avatar, size: 72, shape: 'square', decoration: 'none', frameStyle: 'none' },
      theme: {
        ...p.theme, presetId: 'signal-desk', accent: '#ffd68f', text: '#fff3d4',
        background: '#1b100b', cardColor: '#261b10', gradientColor: '#61401c',
        iconColor: '#ffc876', fx1: '#f7a640', fx2: '#ffde8a',
        fontFamily: 'JetBrains Mono', usernameFontFamily: 'JetBrains Mono', usernameSize: 34, usernameWeight: 700
      },
      effects: {
        ...p.effects, usernameEffect: 'marker', effectColor1: '#784a20', effectColor2: '#b76c2b', extraNameGlow: false,
        cursor: { ...p.effects.cursor, trail: 'none' },
        background: {
          ...p.effects.background, type: 'radial', color1: '#311b0d', color2: '#100b0b',
          filter: 'grain', particleEffect: 'embers', particleSpeed: 0.5, particleIntensity: 0.5, washStrength: 0
        }
      },
      links: { ...p.links, linkStyle: 'minimal', iconStyle: 'plain', glowIcons: false, monochromeIcons: true },
      badges: { ...p.badges, glow: false }
    })
  },
  {
    id: 'paper-studio',
    name: 'Paper Studio',
    subtitle: 'Светлое портфолио с подписями к ссылкам',
    sourceHint: 'bio / Portfolio',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout, cardLayout: 'compact', cardStyle: 'classic', cardSurfacePattern: 'solid',
        cardWidth: 620, cardOpacity: 98, cardBlur: 0, cardRadius: 10,
        borderStyle: 'solid', borderWidth: 1, tiltEnabled: false, entranceAnimation: 'fade',
        elementsStagger: 'none', cornerWidgets: { views: 'inline', audio: 'inline' }
      },
      avatar: { ...p.avatar, size: 80, shape: 'square', decoration: 'none', frameStyle: 'none' },
      theme: {
        ...p.theme, presetId: 'paper-studio', accent: '#934527', text: '#302c27',
        background: '#e5ddd1', cardColor: '#fffcf5', gradientColor: '#dbb99e',
        iconColor: '#794127', fx1: '#9a5230', fx2: '#776c60',
        fontFamily: 'Inter', usernameFontFamily: 'Georgia', usernameSize: 36, usernameWeight: 400,
        letterSpacing: -0.035
      },
      effects: {
        ...p.effects,
        background: {
          ...p.effects.background, type: 'linear', color1: '#ece6db', color2: '#ccb99f', gradientAngle: 155,
          filter: 'grain', particleEffect: 'none', dim: 0, washStrength: 0
        },
        usernameEffect: 'none', extraNameGlow: false,
        cursor: { ...p.effects.cursor, trail: 'none' }
      },
      badges: { ...p.badges, glow: false, monochrome: true, boxStyle: 'none' },
      links: { ...p.links, linkStyle: 'minimal', iconStyle: 'plain', iconSizePx: 32, glowIcons: false, monochromeIcons: true }
    })
  },
  {
    id: 'glacier-code',
    name: 'Glacier Code',
    subtitle: 'Проекты и виджеты в двух колонках',
    sourceHint: 'bio / Maker',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout, cardLayout: 'bento', cardStyle: 'outlined', cardSurfacePattern: 'grid',
        cardWidth: 800, cardRadius: 14, cardOpacity: 92, cardBlur: 8, tiltEnabled: false,
        borderStyle: 'solid', borderAnimated: 'two-corners', entranceAnimation: 'cascade',
        elementsStagger: 'building-blocks', blocksBeforeLinks: true
      },
      avatar: { ...p.avatar, size: 88, shape: 'hexagon', decoration: 'none', frameStyle: 'none' },
      theme: {
        ...p.theme, presetId: 'glacier-code', accent: '#79f2dd', text: '#eef7ff',
        background: '#030d16', cardColor: '#081826', gradientColor: '#105264', iconColor: '#acecfa',
        fx1: '#78e5ff', fx2: '#5cffc5', fontFamily: 'Inter', usernameFontFamily: 'JetBrains Mono',
        usernameSize: 30, usernameWeight: 700, letterSpacing: -0.025
      },
      effects: {
        ...p.effects,
        background: {
          ...p.effects.background, type: 'linear', color1: '#03101c', color2: '#123c47', gradientAngle: 150,
          filter: 'dots', particleEffect: 'prisms', particleIntensity: 0.9, particleSpeed: 0.65,
          dim: 10, washStrength: 0
        },
        usernameEffect: 'gradient', effectColor1: '#c4f4ff', effectColor2: '#60f2d4', extraNameGlow: false,
        cursor: { ...p.effects.cursor, trail: 'ring', trailColor: '#79f2dd' }
      },
      badges: { ...p.badges, glow: false, monochrome: true, boxStyle: 'each-box' },
      links: { ...p.links, linkStyle: 'pills', iconStyle: 'outline', iconSizePx: 32, glowIcons: false, monochromeIcons: true }
    })
  },
  {
    id: 'velvet-radio',
    name: 'Velvet Radio',
    subtitle: 'Музыка, обложка и мягкие огни',
    sourceHint: 'bio / Music',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout, cardLayout: 'float', cardStyle: 'frosted', cardSurfacePattern: 'gradient',
        cardWidth: 476, cardRadius: 32, cardOpacity: 85, cardBlur: 24,
        borderWidth: 1, borderStyle: 'subtle', tiltEnabled: false, entranceAnimation: 'zoom',
        elementsStagger: 'rise-up', cornerWidgets: { views: 'bottom-left', audio: 'detached' }
      },
      avatar: { ...p.avatar, size: 124, shape: 'circle', decoration: 'none', frameStyle: 'gradient' },
      theme: {
        ...p.theme, presetId: 'velvet-radio', accent: '#ffc796', text: '#fff3ec',
        background: '#1e081d', cardColor: '#2c0f22', gradientColor: '#842844',
        iconColor: '#ffe2c4', fx1: '#ff879c', fx2: '#ffbd70',
        fontFamily: 'Onest', usernameFontFamily: 'Playfair Display', usernameSize: 42, usernameWeight: 700
      },
      effects: {
        ...p.effects,
        background: {
          ...p.effects.background, type: 'radial', color1: '#170917', color2: '#8f2f47',
          filter: 'vignette', particleEffect: 'bokeh', particleIntensity: 1.1, particleSpeed: 0.55,
          dim: 15, colorWash: '#180b17', washStrength: 25
        },
        usernameEffect: 'flow', effectColor1: '#ffb2b8', effectColor2: '#ffe0a6', extraNameGlow: false,
        cursor: { ...p.effects.cursor, trail: 'sparkles', trailColor: '#ffc796' }
      },
      audio: { ...p.audio, visualizer: 'waveform' },
      badges: { ...p.badges, glow: false, monochrome: true },
      links: { ...p.links, linkStyle: 'icons', iconStyle: 'circle', iconSizePx: 44, glowIcons: false, monochromeIcons: true }
    })
  },
  {
    id: 'tidal-atlas',
    name: 'Tidal Atlas',
    subtitle: 'Обложка и отдельный экран для историй',
    sourceHint: 'bio / Journal',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout, pageMode: 'sections', cardLayout: 'classic', cardStyle: 'frosted',
        cardSurfacePattern: 'solid', cardWidth: 680, cardRadius: 36, cardOpacity: 76,
        cardBlur: 14, borderWidth: 1, borderStyle: 'subtle', tiltEnabled: false,
        entranceAnimation: 'blur', elementsStagger: 'rise-up',
        sectionMode: { ...p.layout.sectionMode, wide: false, dotsSide: 'right' },
        cornerWidgets: { views: 'inline', audio: 'detached' }
      },
      avatar: { ...p.avatar, size: 112, shape: 'rounded', decoration: 'none', frameStyle: 'thin' },
      theme: {
        ...p.theme, presetId: 'tidal-atlas', accent: '#a4f6df', text: '#eafffb',
        background: '#022027', cardColor: '#092831', gradientColor: '#14847d',
        iconColor: '#bcfff0', fx1: '#6bead9', fx2: '#9ec8ff',
        fontFamily: 'Georgia', usernameFontFamily: 'Space Grotesk',
        usernameSize: 38, usernameWeight: 800, bioSize: 'large', letterSpacing: -0.04
      },
      effects: {
        ...p.effects,
        background: {
          ...p.effects.background, type: 'linear', color1: '#125e69', color2: '#031622', gradientAngle: 175,
          filter: 'none', particleEffect: 'ripples', particleIntensity: 0.9, particleSpeed: 0.7,
          dim: 10, colorWash: '#001523', washStrength: 25
        },
        usernameEffect: 'none', extraNameGlow: false,
        cursor: { ...p.effects.cursor, trail: 'bubbles', trailColor: '#8ee5dd' }
      },
      badges: { ...p.badges, boxStyle: 'none', monochrome: true, glow: false },
      links: { ...p.links, linkStyle: 'cards', iconStyle: 'soft', iconSizePx: 36, glowIcons: false, monochromeIcons: true }
    })
  },
  {
    id: 'aurora-glass',
    name: 'Aurora Glass',
    subtitle: 'Стеклянная карточка, звёзды и сияние',
    sourceHint: 'btw.bio + guns.lol',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'classic',
        cardStyle: 'frosted',
        cardSurfacePattern: 'aurora',
        cardOpacity: 58,
        cardBlur: 20,
        cardRadius: 24,
        borderStyle: 'subtle',
        borderWidth: 1,
        borderAnimated: 'none',
        tiltEnabled: true,
        entranceAnimation: 'rise'
      },
      theme: {
        ...p.theme,
        presetId: 'aurora-glass',
        accent: '#8b5cf6',
        text: '#f8fafc',
        background: '#07070c',
        cardColor: '#0e0d18',
        gradientColor: '#ec4899',
        iconColor: '#ffffff',
        fx1: '#a78bfa',
        fx2: '#38bdf8',
        fontFamily: 'Onest'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'linear', color1: '#090912', color2: '#1f1135', gradientAngle: 145, filter: 'dots', particleEffect: 'stars', dim: 25 },
        usernameEffect: 'glow',
        bioEffect: 'none'
      }
    })
  },
  {
    id: 'cardless-rain',
    name: 'Cardless Rain',
    subtitle: 'Прозрачный оверлей под дождём и искрами',
    sourceHint: 'guns.lol + btw.bio',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'transparent',
        cardStyle: 'transparent',
        cardSurfacePattern: 'solid',
        cardOpacity: 0,
        cardBlur: 0,
        borderWidth: 0,
        borderStyle: 'none',
        tiltEnabled: true,
        entranceAnimation: 'fade'
      },
      theme: {
        ...p.theme,
        presetId: 'cardless-rain',
        accent: '#38bdf8',
        text: '#ffffff',
        background: '#050811',
        cardColor: '#050811',
        gradientColor: '#0ea5e9',
        iconColor: '#ffffff',
        fx1: '#bae6fd',
        fx2: '#38bdf8',
        fontFamily: 'Space Grotesk'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'linear', color1: '#040711', color2: '#0d1b32', gradientAngle: 165, filter: 'vignette', particleEffect: 'diagonal-rain', dim: 20 },
        usernameEffect: 'sparkle',
        bioEffect: 'shine'
      }
    })
  },
  {
    id: 'sakura-pastel',
    name: 'Sakura Pastel',
    subtitle: 'Светлая лавандовая тема с сакурой',
    sourceHint: 'mychar.gg/lyla',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'compact',
        cardStyle: 'frosted',
        cardSurfacePattern: 'gradient',
        cardOpacity: 72,
        cardBlur: 18,
        cardRadius: 24,
        borderStyle: 'solid',
        borderWidth: 1,
        entranceAnimation: 'blur'
      },
      theme: {
        ...p.theme,
        presetId: 'sakura-pastel',
        accent: '#db2777',
        text: '#1f1224',
        background: '#fdf2f8',
        cardColor: '#ffd6fb',
        gradientColor: '#f3d3ff',
        iconColor: '#1f1224',
        fx1: '#f9a8d4',
        fx2: '#f472b6',
        fontFamily: 'Rajdhani'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'linear', color1: '#fce7f3', color2: '#ede9fe', gradientAngle: 135, filter: 'none', particleEffect: 'sakura', dim: 0, washStrength: 0 },
        usernameEffect: 'gradient', effectColor1: '#84204a', effectColor2: '#642779',
        bioEffect: 'none'
      }
    })
  },
  {
    id: 'bento-gamer',
    name: 'Bento Gamer',
    subtitle: 'Широкий хедер + 2-колоночная сетка блоков',
    sourceHint: 'mychar.gg/hypnotic',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'bento',
        cardStyle: 'frosted',
        cardSurfacePattern: 'grid',
        cardWidth: 780,
        cardOpacity: 52,
        cardBlur: 16,
        cardRadius: 18,
        borderStyle: 'glow',
        borderWidth: 1,
        borderAnimated: 'two-corners',
        entranceAnimation: 'cascade'
      },
      theme: {
        ...p.theme,
        presetId: 'bento-gamer',
        accent: '#22d3ee',
        text: '#ecfeff',
        background: '#050b12',
        cardColor: '#081421',
        gradientColor: '#0ea5e9',
        iconColor: '#67e8f9',
        fx1: '#22d3ee',
        fx2: '#3b82f6',
        fontFamily: 'Orbitron'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'linear', color1: '#040911', color2: '#0d2238', gradientAngle: 150, filter: 'dots', particleEffect: 'embers', dim: 30 },
        usernameEffect: 'neon',
        bioEffect: 'none'
      }
    })
  },
  {
    id: 'cinematic-split',
    name: 'Cinematic Split',
    subtitle: 'Диагональный экран: сцена слева, профиль справа',
    sourceHint: 'vaults.lol/crispy/2',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'cinematic-split',
        cardStyle: 'classic',
        cardSurfacePattern: 'solid',
        cardOpacity: 85,
        cardBlur: 12,
        cardRadius: 20,
        tiltEnabled: false,
        entranceAnimation: 'unfold'
      },
      theme: {
        ...p.theme,
        presetId: 'cinematic-split',
        accent: '#f43f5e',
        text: '#fff1f2',
        background: '#09070b',
        cardColor: '#120d14',
        gradientColor: '#be123c',
        iconColor: '#fda4af',
        fx1: '#fb7185',
        fx2: '#f43f5e',
        fontFamily: 'Onest'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'linear', color1: '#17070c', color2: '#09060d', gradientAngle: 125, filter: 'grain', particleEffect: 'diagonal-rain', dim: 20 },
        usernameEffect: 'wave',
        bioEffect: 'none'
      }
    })
  },
  {
    id: 'float-islands',
    name: 'Float Islands',
    subtitle: 'Раздельные стеклянные островки и параллакс',
    sourceHint: 'vaults.lol/bias',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'float',
        cardStyle: 'frosted',
        cardSurfacePattern: 'solid',
        cardOpacity: 50,
        cardBlur: 22,
        cardRadius: 22,
        borderStyle: 'subtle',
        tiltEnabled: true,
        tiltMode: 'parallax',
        entranceAnimation: 'zoom'
      },
      theme: {
        ...p.theme,
        presetId: 'float-islands',
        accent: '#f5c451',
        text: '#fefce8',
        background: '#0a0908',
        cardColor: '#141210',
        gradientColor: '#ca8a04',
        iconColor: '#fde68a',
        fx1: '#f5c451',
        fx2: '#fb923c',
        fontFamily: 'Playfair Display'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'radial', color1: '#1d160c', color2: '#080706', gradientAngle: 180, filter: 'vignette', particleEffect: 'fireflies', dim: 20 },
        usernameEffect: 'flow',
        bioEffect: 'none'
      }
    })
  },
  {
    id: 'dock-glass',
    name: 'Dock Glass',
    subtitle: 'Тёплое стекло внизу слева + волна и зерно',
    sourceHint: 'bio / Dock',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'dock-bottom-left',
        cardStyle: 'frosted',
        cardSurfacePattern: 'gradient',
        cardWidth: 440,
        cardOpacity: 88,
        cardBlur: 14,
        cardRadius: 26,
        borderStyle: 'subtle',
        borderWidth: 1,
        tiltEnabled: true,
        tiltStrength: 3,
        entranceAnimation: 'rise'
      },
      theme: {
        ...p.theme,
        presetId: 'dock-glass',
        accent: '#f6d2c5',
        text: '#faf6f3',
        background: '#19181f',
        cardColor: '#251e2c',
        gradientColor: '#191b29',
        iconColor: '#f6d2c5',
        fx1: '#f6d2c5',
        fx2: '#c5bfc9',
        fontFamily: 'Georgia'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'linear', color1: '#24222e', color2: '#0e0d18', gradientAngle: 145, filter: 'grain', particleEffect: 'none', dim: 28 },
        usernameEffect: 'none',
        bioEffect: 'none'
      }
    })
  },
  {
    id: 'terminal-cli',
    name: 'Terminal CLI',
    subtitle: 'Интерактивный терминал с командами профиля',
    sourceHint: 'btw.bio Terminal',
    apply: (p) => ({
      ...p,
      layout: {
        ...p.layout,
        pageMode: 'terminal',
        cardLayout: 'classic',
        cardOpacity: 88,
        cardBlur: 10,
        cardRadius: 16,
        terminalMode: { ...p.layout.terminalMode, theme: 'green', typingSpeed: 7 }
      },
      theme: {
        ...p.theme,
        presetId: 'terminal-cli',
        accent: '#22c55e',
        text: '#dcfce7',
        background: '#030804',
        cardColor: '#061108',
        gradientColor: '#16a34a',
        iconColor: '#4ade80',
        fx1: '#22c55e',
        fx2: '#10b981',
        fontFamily: 'JetBrains Mono'
      },
      effects: {
        ...p.effects,
        background: { ...p.effects.background, type: 'solid', color1: '#030804', color2: '#041207', filter: 'old-tv', particleEffect: 'matrix', dim: 35 },
        usernameEffect: 'scramble',
        bioEffect: 'none'
      }
    })
  },
  {
    id: 'romash-glass',
    name: 'Guns Classic (Romash)',
    subtitle: 'Тёмное стекло без рамки, снег, Discord-пилюля и нижний плеер',
    sourceHint: 'guns.lol/romash_10',
    apply: (p) => ({
      ...p,
      avatar: {
        ...p.avatar,
        shape: 'circle',
        size: 118,
        frameStyle: 'none'
      },
      layout: {
        ...p.layout,
        pageMode: 'card',
        cardLayout: 'classic',
        alignment: 'center',
        pageScale: 100,
        cardStyle: 'frosted',
        cardSurfacePattern: 'solid',
        cardWidth: 640,
        cardOpacity: 13,
        cardBlur: 10,
        cardRadius: 20,
        borderStyle: 'none',
        borderWidth: 0,
        borderAnimated: 'none',
        tiltEnabled: false,
        entranceAnimation: 'rise',
        cornerWidgets: { views: 'card-bottom-left', audio: 'detached' },
        blocksBeforeLinks: true
      },
      theme: {
        ...p.theme,
        presetId: 'romash-glass',
        accent: '#ffffff',
        text: '#ffffff',
        background: '#080808',
        cardColor: '#1b1b1b',
        gradientColor: '#1b1b1b',
        iconColor: '#ffffff',
        fx1: '#ffffff',
        fx2: '#e2e8f0',
        fontFamily: 'Onest',
        usernameSize: 40,
        usernameWeight: 600,
        bioSize: 'medium'
      },
      effects: {
        ...p.effects,
        splash: { ...p.effects.splash, enabled: true, style: 'blur-curtain', text: 'click to enter...', subtitle: '' },
        background: { ...p.effects.background, type: 'solid', color1: '#080808', color2: '#080808', filter: 'none', particleEffect: 'snow', particleIntensity: 1, dim: 15 },
        usernameEffect: 'sparkle',
        bioEffect: 'none',
        effectColor1: '#ffffff',
        effectColor2: '#cbd5e1',
        cursor: { ...p.effects.cursor, trail: 'none', clickSound: 'none' }
      },
      audio: {
        ...p.audio,
        enabled: true,
        autoplayOnEnter: true,
        playerStyle: 'detached',
        showCornerVolume: true,
        visualizer: 'off'
      },
      links: {
        ...p.links,
        linkStyle: 'icons',
        iconStyle: 'plain',
        iconSizePx: 38,
        monochromeIcons: false,
        glowIcons: false,
        align: 'center'
      },
      analytics: { ...p.analytics, showViewsBadge: true, trackViews: true, enableLikes: false }
    })
  }
];

function applyAppearance(owner: ProfileConfigV1, look: ProfileConfigV1): ProfileConfigV1 {
  const bg = owner.effects.background;
  const media = bg.type === 'image' || bg.type === 'video';
  const layout = look.layout;
  const corners = owner.layout.cornerWidgets;
  return {
    ...owner,
    layout: {
      ...layout,
      terminalMode: { ...layout.terminalMode, promptName: owner.layout.terminalMode.promptName },
      sectionMode: { ...layout.sectionMode, scrollHint: owner.layout.sectionMode.scrollHint },
      cornerWidgets: {
        views: corners.views === 'hidden' ? 'hidden' : layout.cornerWidgets.views,
        audio: corners.audio === 'hidden' ? 'hidden' : layout.cornerWidgets.audio
      }
    },
    theme: {
      ...look.theme,
      customFontUrl: owner.theme.customFontUrl,
      customFontName: owner.theme.customFontName
    },
    avatar: {
      ...owner.avatar,
      size: look.avatar.size,
      shape: look.avatar.shape,
      frameStyle: look.avatar.frameStyle,
      frameColor: look.theme.accent,
      decoration: owner.avatar.decoration === 'custom' ? 'custom' : look.avatar.decoration
    },
    links: {
      ...look.links, mobileLinkStyle: owner.links.mobileLinkStyle,
      randomizeOrder: owner.links.randomizeOrder, items: owner.links.items
    },
    badges: { ...look.badges, items: owner.badges.items },
    audio: {
      ...owner.audio,
      showCornerVolume: owner.audio.showCornerVolume || (!owner.audio.tracks.length && look.audio.showCornerVolume),
      visualizer: look.theme.presetId === 'velvet-radio' ? look.audio.visualizer : owner.audio.visualizer
    },
    effects: {
      ...look.effects,
      typewriter: owner.effects.typewriter,
      splash: { ...owner.effects.splash, style: look.effects.splash.style },
      cursor: {
        ...owner.effects.cursor,
        trail: look.effects.cursor.trail,
        trailColor: look.effects.cursor.trailColor
      },
      background: {
        ...look.effects.background,
        type: media ? bg.type : look.effects.background.type,
        mediaUrl: bg.mediaUrl, mobileVideoUrl: bg.mobileVideoUrl, posterUrl: bg.posterUrl,
        videoMuted: bg.videoMuted, videoOpacity: bg.videoOpacity, mediaBlur: bg.mediaBlur, fit: bg.fit
      }
    }
  };
}

export const SKIN_PRESETS: ThemePreset[] = skinTemplates.map((template) => ({
  ...template,
  apply: (current) => applyAppearance(current, template.apply(createDefaultProfile()))
}));
