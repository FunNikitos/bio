<script lang="ts">
  import { cloneProfile, createDefaultProfile, type ProfileConfigV1 } from '../../schema/profile';
  import { buildBackgroundStyle, buildCardSurfaceStyle } from '../../engine/themeCss';
  import { BUILTIN_FONTS, COLOR_SWATCHES, resolveFontStack, SKIN_PRESETS } from '../../schema/presets';

  interface Props {
    draft: ProfileConfigV1;
    advanced: boolean;
    onApplyPreset: (next: ProfileConfigV1) => void;
    onUpload: (file: File, apply: (url: string) => void) => void;
    onMutate: () => void;
  }

  let { draft = $bindable(), advanced, onApplyPreset, onUpload, onMutate }: Props = $props();
  let newPhrase = $state('');
  let expanded = $state(true);
  // No thumbnails to download: preview the same styling tokens the public profile uses.
  const themes = SKIN_PRESETS.map((preset) => {
    const sample = preset.apply(createDefaultProfile());
    return {
      preset, layout: sample.layout, theme: sample.theme, avatar: sample.avatar,
      linkStyle: sample.links.linkStyle, particle: sample.effects.background.particleEffect,
      background: buildBackgroundStyle(sample), card: buildCardSurfaceStyle(sample),
      nameFont: resolveFontStack(sample.theme.usernameFontFamily || sample.theme.fontFamily)
    };
  });

  function addPhrase() {
    const clean = newPhrase.trim();
    if (!clean) return;
    draft.effects.typewriter.phrases = [...draft.effects.typewriter.phrases, clean];
    newPhrase = '';
    onMutate();
  }
</script>

<div class="adm-group themes">
  <div class="adm-head-row">
    <h3>Темы оформления</h3>
    <button class="adm-mini" type="button" aria-expanded={expanded} aria-controls="theme-gallery" onclick={() => { expanded = !expanded; }}>
      {expanded ? 'Свернуть' : 'Все темы (' + themes.length + ')'}
    </button>
  </div>
  <p class="adm-hint">Тема меняет макет, цвета и эффекты. Ваши тексты, ссылки, фото, видео и музыка сохранятся.</p>
  <div class="skins-grid" id="theme-gallery" hidden={!expanded}>
    {#each themes as { preset, layout, theme, avatar, linkStyle, particle, background, card, nameFont } (preset.id)}
      {@const active = draft.theme.presetId === preset.id}
      <button
        type="button"
        class="skin-card"
        class:active
        data-preset={preset.id}
        aria-pressed={active}
        aria-label={preset.name}
        onclick={() => onApplyPreset(preset.apply(cloneProfile(draft)))}
      >
        <span
          class="sample {layout.cardLayout} {layout.pageMode}"
          style:background={background} style:--ink={theme.text} style:--accent={theme.accent}
          style:--fx1={theme.fx1} style:--fx2={theme.fx2} style:--surface={card}
          style:--r={layout.cardRadius / 4 + 'px'} aria-hidden="true"
        >
          <i class="particles {particle}"></i>
          <i class="tile">
            {#if layout.pageMode === 'terminal'}
              <i class="command">&gt; whoami</i>
              <i class="command">&gt; links_</i>
            {:else}
              <i class="mini-header">
                <i class="mini-avatar {avatar.shape}"></i>
                <i class="mini-name" style:font-family={nameFont} style:font-weight={theme.usernameWeight}>
                  {draft.identity.displayName || draft.identity.username || 'bio'}
                </i>
              </i>
              <i class="mini-bio"></i>
              {#if layout.pageMode === 'sections'}
                <i class="mini-arrow">↓</i>
              {:else}
                <i class="mini-links {linkStyle}"><i></i><i></i><i></i></i>
              {/if}
            {/if}
          </i>
          {#if active}<i class="selected">✓</i>{/if}
        </span>
        <strong>{preset.name}</strong>
        <span class="subtitle">{preset.subtitle}</span>
      </button>
    {/each}
  </div>
</div>


<div class="adm-group">
  <h3>Палитра</h3>
  <div class="adm-grid4">
    <label>Акцент <input type="color" bind:value={draft.theme.accent} oninput={onMutate} /></label>
    <label>Текст <input type="color" bind:value={draft.theme.text} oninput={onMutate} /></label>
    <label>Карточка <input type="color" bind:value={draft.theme.cardColor} oninput={onMutate} /></label>
    <label>Градиент <input type="color" bind:value={draft.theme.gradientColor} oninput={onMutate} /></label>
    <label>Фон <input type="color" bind:value={draft.theme.background} oninput={onMutate} /></label>
    <label>Иконки <input type="color" bind:value={draft.theme.iconColor} oninput={onMutate} /></label>
    <label>Эффект 1 <input type="color" bind:value={draft.theme.fx1} oninput={onMutate} /></label>
    <label>Эффект 2 <input type="color" bind:value={draft.theme.fx2} oninput={onMutate} /></label>
  </div>

  <div class="swatch-row">
    {#each COLOR_SWATCHES as sw}
      <button
        type="button"
        class="swatch-dot"
        style="background:{sw}"
        title="Акцент {sw}"
        onclick={() => { draft.theme.accent = sw; onMutate(); }}
      ></button>
    {/each}
  </div>
</div>

<div class="adm-group">
  <h3>Шрифты и типографика</h3>
  <div class="adm-grid2">
    <label>Основной шрифт
      <select bind:value={draft.theme.fontFamily} onchange={onMutate}>
        {#each BUILTIN_FONTS as f}
          <option value={f.id}>{f.label}</option>
        {/each}
        {#if draft.theme.customFontUrl}
          <option value="custom">Свой шрифт ({draft.theme.customFontName || 'Custom'})</option>
        {/if}
      </select>
    </label>
    <label>Масштаб шрифта: {draft.theme.fontSizeScale}x
      <input type="range" min="0.75" max="1.5" step="0.05" bind:value={draft.theme.fontSizeScale} oninput={onMutate} />
    </label>
  </div>

  <div class="adm-grid3">
    <label>Размер ника: {draft.theme.usernameSize}px
      <input type="range" min="18" max="96" step="1" bind:value={draft.theme.usernameSize} oninput={onMutate} />
    </label>
    <label>Жирность ника
      <select bind:value={draft.theme.usernameWeight} onchange={onMutate}>
        <option value={400}>Regular (400)</option>
        <option value={600}>Semibold (600)</option>
        <option value={700}>Bold (700)</option>
        <option value={800}>ExtraBold (800)</option>
        <option value={900}>Black (900)</option>
      </select>
    </label>
    <label>Размер био
      <select bind:value={draft.theme.bioSize} onchange={onMutate}>
        <option value="small">Small</option>
        <option value="medium">Medium</option>
        <option value="large">Large</option>
      </select>
    </label>
  </div>

  {#if advanced}
    <div class="adm-row">
      <label class="adm-upload">
        Загрузить шрифт (.woff2/.ttf/.otf)
        <input type="file" accept=".woff2,.woff,.ttf,.otf" onchange={(e) => {
          const f = (e.target as HTMLInputElement).files?.[0];
          if (f) onUpload(f, (url) => {
            draft.theme.customFontUrl = url;
            draft.theme.customFontName = f.name.replace(/\.[^.]+$/, '') || 'CustomFont';
            draft.theme.fontFamily = 'custom';
            onMutate();
          });
        }} />
      </label>
      <input type="text" placeholder="Имя шрифта..." bind:value={draft.theme.customFontName} oninput={onMutate} />
    </div>
  {/if}
</div>

<div class="adm-group">
  <h3>Эффекты текста (имя и био)</h3>
  <div class="adm-grid2">
    <label>Эффект имени
      <select bind:value={draft.effects.usernameEffect} onchange={onMutate}>
        <option value="none">Нет</option>
        <option value="glow">Свечение</option>
        <option value="neon">Неон</option>
        <option value="rainbow">Радуга</option>
        <option value="gradient">Градиент</option>
        <option value="flow">Перелив</option>
        <option value="shine">Блик</option>
        <option value="chrome">Жидкий хром</option>
        <option value="marker">Маркер</option>
        <option value="glitch">Помехи</option>
        <option value="wave">Волна по буквам</option>
        <option value="sparkle">Искры</option>
        <option value="typewriter">Печатная машинка</option>
        <option value="scramble">Расшифровка</option>
        <option value="fuzzy">Мягкий фокус</option>
        <option value="outline">Контур</option>
        <option value="shadow3d">Объёмная тень</option>
        <option value="heartbeat">Пульс</option>
      </select>
    </label>
    <label>Эффект описания
      <select bind:value={draft.effects.bioEffect} onchange={onMutate}>
        <option value="none">Нет</option>
        <option value="glow">Свечение</option>
        <option value="gradient">Градиент</option>
        <option value="rainbow">Радуга</option>
        <option value="shine">Блик</option>
        <option value="chrome">Жидкий хром</option>
        <option value="marker">Маркер</option>
        <option value="glitch">Помехи</option>
        <option value="wave">Волна по буквам</option>
        <option value="typewriter">Печатная машинка</option>
        <option value="scramble">Расшифровка</option>
        <option value="fade-lines">Появление сверху</option>
      </select>
    </label>
  </div>

  <div class="adm-grid2">
    <label>Цвет текстового эффекта 1 <input type="color" bind:value={draft.effects.effectColor1} oninput={onMutate} /></label>
    <label>Цвет текстового эффекта 2 <input type="color" bind:value={draft.effects.effectColor2} oninput={onMutate} /></label>
  </div>

  {#if draft.effects.bioEffect === 'typewriter' || draft.effects.usernameEffect === 'typewriter'}
    <div class="typewriter-box">
      <div class="adm-grid3">
        <label>Скорость печати: {draft.effects.typewriter.typeSpeed}
          <input type="range" min="1" max="10" step="1" bind:value={draft.effects.typewriter.typeSpeed} oninput={onMutate} />
        </label>
        <label>Скорость удаления: {draft.effects.typewriter.deleteSpeed}
          <input type="range" min="1" max="10" step="1" bind:value={draft.effects.typewriter.deleteSpeed} oninput={onMutate} />
        </label>
        <label>Каретка
          <select bind:value={draft.effects.typewriter.caret} onchange={onMutate}>
            <option value="bar">Bar |</option>
            <option value="block">Block █</option>
            <option value="underscore">Underscore _</option>
            <option value="none">Скрыть</option>
          </select>
        </label>
      </div>
      <div class="tag-row">
        <input type="text" placeholder="Новая фраза для печатной машинки..." bind:value={newPhrase} onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), addPhrase())} />
        <button type="button" class="adm-btn" onclick={addPhrase}>+ Фраза</button>
      </div>
      <div class="tag-pills">
        {#each draft.effects.typewriter.phrases as ph, idx}
          <button type="button" class="tag-chip" onclick={() => { draft.effects.typewriter.phrases = draft.effects.typewriter.phrases.filter((_, i) => i !== idx); onMutate(); }}>{ph} ×</button>
        {/each}
      </div>
    </div>
  {/if}
</div>


<style>
  .skins-grid[hidden] { display: none; }
  .themes .skin-card {
    display: grid; grid-template-rows: auto auto 1fr;
    align-content: start; gap: 5px; padding: 5px 5px 10px; min-width: 0;
    background: #10101b; transition: background-color .15s, border-color .15s;
  }
  .themes .skin-card.active { background: #27203f; border-color: #b193ff; }
  .skin-card strong, .skin-card .subtitle { padding: 0 5px; overflow-wrap: anywhere; }
  .skin-card strong { font-size: .86rem; font-weight: 650; margin-top: 3px; }
  .skin-card .subtitle { font-size: .73rem; line-height: 1.4; color: #b4b1c8; }
  .skin-card .sample {
    position: relative; isolation: isolate; overflow: hidden; width: 100%; height: 92px;
    color: var(--ink); display: grid; place-items: center; border-radius: 8px;
  }
  .sample i { display: block; font-style: normal; }
  .sample .tile {
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    width: 62%; max-width: 128px; height: 74%; gap: 4px; padding: 6px;
    background: var(--surface); border-radius: var(--r);
    border: 1px solid color-mix(in srgb, var(--ink) 22%, transparent);
    box-shadow: 0 5px 11px #0003;
  }
  .sample .mini-header, .sample .mini-links {
    display: flex; align-items: center; justify-content: center;
    gap: 3px; min-width: 0; width: 100%;
  }
  .sample .mini-header { flex-direction: column; }
  .mini-avatar {
    flex: none; width: 16px; height: 16px; border-radius: 50%;
    background: linear-gradient(135deg, var(--accent), var(--fx2));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 30%, transparent);
  }
  .mini-avatar.square { border-radius: 1px; }
  .mini-avatar.rounded { border-radius: 4px; }
  .mini-avatar.hexagon { border-radius: 0; clip-path: polygon(50% 0,95% 25%,95% 75%,50% 100%,5% 75%,5% 25%); }
  .mini-name {
    font-size: 10px; line-height: 1.2; min-width: 0; max-width: 100%;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .mini-bio { width: 60%; opacity: .48; height: 2px; background: var(--ink); border-radius: 2px; }
  .mini-links i { height: 5px; width: 19%; border-radius: 5px; background: var(--accent); opacity: .78; }
  .mini-links.icons i { width: 7px; height: 7px; }
  .mini-links.minimal { flex-direction: column; align-items: flex-start; }
  .mini-links.minimal i { width: 100%; height: 3px; border-radius: 1px; }
  .sample.compact .mini-header, .sample.dock-bottom-left .mini-header { flex-direction: row; justify-content: flex-start; gap: 6px; }
  .compact .mini-bio, .dock-bottom-left .mini-bio { align-self: flex-start; }
  .compact .tile, .bento .tile { width: 78%; }
  .bento .mini-links i { width: 46%; border-radius: 2px; height: 10px; opacity: .3; }
  .bento .mini-links i:last-child { display: none; }
  .sample .selected {
    position: absolute; top: 5px; right: 5px; display: grid; place-items: center;
    background: #623cc2; color: white; font: 700 11px system-ui; width: 19px; height: 19px;
    border-radius: 50%; border: 1px solid #fff9;
  }
  .transparent .tile { box-shadow: none; border: 0; }
  .cinematic-split .tile { width: 49%; margin-left: 43%; }
  .cinematic-split::before {
    content: ''; position: absolute; inset: 0 45% 0 0; z-index: -1;
    clip-path: polygon(0 0,100% 0,85% 100%,0 100%);
    background: linear-gradient(145deg, var(--fx1), transparent 80%); opacity: .56;
  }
  .dock-bottom-left .tile { width: 65%; height: 55%; place-self: end start; margin: 0 0 7px 7px; }
  .float .tile { height: 55%; margin-bottom: 20px; position: relative; }
  .float .mini-links { position: absolute; top: calc(100% + 5px); height: 16px; background: var(--surface); border: inherit; border-radius: inherit; }
  .terminal .tile { align-items: flex-start; font: 9px ui-monospace, monospace; color: var(--accent); width: 72%; }
  .sections .mini-arrow { font-size: 12px; line-height: 1; color: var(--accent); }
  .sections::after { content: ''; position: absolute; right: 8%; top: 42%; width: 4px; height: 4px; border-radius: 50%; background: var(--accent); box-shadow: 0 7px #fff5; }
  .particles { position: absolute; z-index: -1; inset: 0; opacity: .72; pointer-events: none; }
  .particles.stars, .particles.snow, .particles.embers, .particles.fireflies, .particles.sakura {
    background:
      radial-gradient(1.3px 1.3px at 20% 30%, var(--fx1), transparent) 0 0/24px 19px,
      radial-gradient(1.8px 1.8px at 70% 80%, var(--fx2), transparent) 0 0/35px 30px;
  }
  .particles.diagonal-rain { background: repeating-linear-gradient(115deg, transparent 0 9px,var(--fx1) 10px,transparent 11px 15px); opacity: .23; }
  .particles.prisms { background: conic-gradient(from 220deg at 20% 65%, transparent, var(--fx1) 45deg, transparent 46deg, var(--fx2) 85deg, transparent 86deg); opacity: .46; }
  .particles.bokeh { background: radial-gradient(16px at 15% 34%,var(--fx1),transparent), radial-gradient(25px at 88% 75%,var(--fx2),transparent); }
  .particles.ripples { background: repeating-radial-gradient(ellipse at 30% 90%, transparent 0 14px, var(--fx1) 15px, transparent 16px 27px); opacity: .4; }
  .particles.matrix { background: repeating-linear-gradient(0deg,#000 0 1px, transparent 1px 3px), linear-gradient(90deg, transparent, #007638, transparent); }
  .demo .adm-hint { line-height: 1.5; color: #d7c6b6; }
  .demo .adm-btn { background: #fbbf2410; border-color: #daa56566; color: #fde4bb; }
  @media (max-width: 365px) { .themes .skin-card strong { font-size: .75rem; } }
</style>
