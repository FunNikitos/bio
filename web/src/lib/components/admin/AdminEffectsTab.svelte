<script module lang="ts">
  import type { ParticleEffect, ProfileConfigV1 } from '../../schema/profile';
  import { GRADIENT_PRESETS } from '../../schema/presets';
  import { playClickSound } from '../../engine/effects/cursorEngine';

  // Compact, static line art keeps the whole library visible without 17 animation loops.
  const particles: { id: ParticleEffect; label: string; path: string }[] = [
    { id: 'none', label: 'Без эффекта', path: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M6 6l12 12' },
    { id: 'aurora', label: 'Сияние', path: 'M2 14C8 14 9 4 14 4S18 10 22 9M2 18C9 18 11 8 14 8S18 14 22 13M5 21c7-1 6-10 11-7l5 4' },
    { id: 'meteors', label: 'Звездопад', path: 'M21 3 9 15m5-12-9 9m15-3-7 7M7 14l1.5 3 3 1.5-3 1L7 22l-1.5-2.5L3 18l2.5-1z' },
    { id: 'bokeh', label: 'Боке', path: 'M8 5a5 5 0 1 1 0 10A5 5 0 0 1 8 5m8 6a5 5 0 1 1 0 10 5 5 0 0 1 0-10m2-9a2 2 0 1 1 0 4 2 2 0 0 1 0-4' },
    { id: 'ribbons', label: 'Ленты', path: 'M2 10Q7 3 12 10T22 10M2 14Q7 7 12 14T22 14M2 18Q7 11 12 18T22 18' },
    { id: 'ripples', label: 'Круги на воде', path: 'M12 4c-4 5-4 7 0 7s4-2 0-7m-5 8C-5 18 30 18 17 12M4 13c-11 10 27 10 16 0' },
    { id: 'prisms', label: 'Призмы', path: 'M3 9l5-5h8l5 5-9 11zM3 9h18M8 4l4 16 4-16' },
    { id: 'stars', label: 'Звёзды', path: 'M9 5Q9 13 2 13q7 0 7 8 0-8 7-8-7 0-7-8M18 2v7m-3.5-3.5h7M19 16v4m-2-2h4' },
    { id: 'fireflies', label: 'Светлячки', path: 'M10 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0-5v2m0 16v2M2 6l2 1m12 10 2 1M2 18l2-1M17 7l2-1m1 4v4m-2-2h4' },
    { id: 'snow', label: 'Снег', path: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M5 4v4L2 9M5 20v-4l-3-1M19 4v4l3 1M19 20v-4l3-1' },
    { id: 'rain', label: 'Дождь', path: 'M4 6v5m5-8v10m5-8v4m5-6v10M4 15v5m5-4v3m5-6v8m5-4v4' },
    { id: 'diagonal-rain', label: 'Ливень', path: 'M8 3l-5 8M14 3 3 21M20 3l-5 8m5 1-5 8m-3-5-3 5' },
    { id: 'sakura', label: 'Сакура', path: 'M12 10C3 1 20-2 14 9c9-8 13 6 1 4 11 5-2 15-3 2-1 13-14 3-3-2C-4 15 1 1 12 10Z' },
    { id: 'embers', label: 'Искры', path: 'M11 3c4 3 1 8 6 9l1-5c8 15-12 18-13 9-1-4 4-4 6-13ZM9 20l3-7 3 7' },
    { id: 'bubbles', label: 'Пузырьки', path: 'M9 8a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13m8-6a3 3 0 1 1 0 6 3 3 0 0 1 0-6M6 14q0-2 2-3m12 2v.1' },
    { id: 'matrix', label: 'Матрица', path: 'M4 3h3v7H4zM12 3v7m5-7h3v7h-3zM5 14v7m5-7h3v7h-3zm9 0v7' },
    { id: 'geometric', label: 'Сетка', path: 'M4 6l12-3 5 11-10 7-8-5zM4 6l7 15 5-18M4 6l17 8-18 2' },
    { id: 'confetti', label: 'Конфетти', path: 'M2 22l4-13 9 9zM5 13l6 6m-1-12q4 0 2-5m3 8 5-5m-3 9q0-3 5-2M5 3h1m13 16h1' }
  ];

  export const particleKeywords = particles.map(({ id, label }) => id + ' ' + label).join(' ');

  const looks = [
    { id: 'aurora', name: 'Полярная ночь', colors: ['#53f5c2', '#8e83ff'], intensity: 1.2, speed: 0.6 },
    { id: 'sakura', name: 'Ханами', colors: ['#ff98ba', '#ffe2bc'], intensity: 0.9, speed: 0.8 },
    { id: 'meteors', name: 'Персеиды', colors: ['#9ecbff', '#e3b6ff'], intensity: 1.4, speed: 1.1 }
  ] as const;
</script>

<script lang="ts">
  interface Props {
    draft: ProfileConfigV1;
    advanced: boolean;
    onUpload: (file: File, apply: (url: string) => void) => void;
    onMutate: (event?: Event) => void;
    onPreviewSplash: () => void;
  }

  let { draft = $bindable(), advanced, onUpload, onMutate, onPreviewSplash }: Props = $props();
  const bg = $derived(draft.effects.background);
  const splash = $derived(draft.effects.splash);
  const cursor = $derived(draft.effects.cursor);
  const usesMedia = $derived(bg.type === 'image' || bg.type === 'video');
  const colored = $derived(!['snow', 'confetti'].includes(bg.particleEffect));

  function applyLook(look: typeof looks[number]) {
    bg.particleEffect = look.id;
    bg.particleIntensity = look.intensity;
    bg.particleSpeed = look.speed;
    [draft.theme.fx1, draft.theme.fx2] = look.colors;
    onMutate();
  }
</script>

<div class="adm-group effects-panel">
  <div class="adm-head-row">
    <h3>Эффекты фона</h3>
    <span class="count">{particles.length - 1} эффектов</span>
  </div>
  <div class="looks" role="group" aria-label="Готовые сочетания частиц и цветов">
    {#each looks as look (look.id)}
      <button
        type="button" class="look {look.id}" onclick={() => applyLook(look)}
        title="Применить частицы, их цвета, интенсивность и скорость"
      >
        <span>{look.name}</span>
      </button>
    {/each}
  </div>
  <p class="adm-hint">Наборы меняют только частицы и их цвета. Фон и музыка останутся прежними.</p>

  <div class="particle-grid" role="group" aria-label="Частицы">
    {#each particles as p (p.id)}
      <button
        type="button" data-effect={p.id} aria-pressed={bg.particleEffect === p.id}
        onclick={() => { bg.particleEffect = p.id; onMutate(); }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d={p.path} />
        </svg>
        {p.label}
      </button>
    {/each}
  </div>

  {#if bg.particleEffect !== 'none'}
    <div class="adm-grid2 controls">
      <label>
        <span>Интенсивность <b>{bg.particleIntensity}×</b></span>
        <input type="range" min="0.2" max="2.5" step="0.1" data-property="particleIntensity" bind:value={bg.particleIntensity} oninput={onMutate} />
      </label>
      <label>
        <span>Скорость <b>{bg.particleSpeed ?? 1}×</b></span>
        <input type="range" min="0.25" max="2" step="0.05" data-property="particleSpeed" bind:value={bg.particleSpeed} oninput={onMutate} />
      </label>
    </div>
    {#if colored}
      <div class="adm-grid2 colors">
        <label><input type="color" bind:value={draft.theme.fx1} oninput={onMutate} aria-label="Первый цвет частиц" />{draft.theme.fx1}</label>
        <label><input type="color" bind:value={draft.theme.fx2} oninput={onMutate} aria-label="Второй цвет частиц" />{draft.theme.fx2}</label>
      </div>
    {/if}
    <p class="adm-hint motion-hint">Анимация ограничена системной настройкой уменьшения движения.</p>
  {/if}
</div>

<div class="adm-group">
  <h3>Фон и освещение</h3>
  <div class="adm-grid2">
    <label>Тип фона
      <select bind:value={bg.type} onchange={onMutate}>
        <option value="solid">Один цвет</option>
        <option value="linear">Линейный градиент</option>
        <option value="radial">Радиальный градиент</option>
        <option value="image">Изображение / GIF</option>
        <option value="video">Видео (MP4 / WebM)</option>
      </select>
    </label>
    <label>Фильтр
      <select bind:value={bg.filter} onchange={onMutate}>
        <option value="none">Нет</option>
        <option value="dots">Точки</option>
        <option value="grain">Зерно</option>
        <option value="vignette">Виньетка</option>
        <option value="blur">Размытие</option>
        <option value="night">Ночь</option>
        <option value="old-tv">Старый телевизор</option>
      </select>
    </label>
  </div>
  {#if usesMedia}
    <div class="adm-row">
      <label class="adm-upload">
        Загрузить {bg.type === 'video' ? 'видео' : 'изображение'}
        <input type="file" accept={bg.type === 'video' ? 'video/mp4,video/webm' : 'image/*'} onchange={(e) => {
          const file = e.currentTarget.files?.[0];
          if (file) onUpload(file, (url) => { bg.mediaUrl = url; onMutate(); });
        }} />
      </label>
      <input type="text" aria-label="URL фона" placeholder="Адрес файла" bind:value={bg.mediaUrl} oninput={onMutate} />
    </div>
    {#if bg.type === 'video'}
      <label>Лёгкое видео для телефона
        <input type="text" placeholder="Необязательно, URL файла" bind:value={bg.mobileVideoUrl} oninput={onMutate} />
      </label>
      <div class="adm-row">
        <label class="adm-upload">
          Загрузить лёгкое видео
          <input type="file" accept="video/mp4,video/webm" onchange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) onUpload(file, (url) => { bg.mobileVideoUrl = url; onMutate(); });
          }} />
        </label>
      </div>
      <p class="adm-hint">Работает на ширине до 600 px, в том числе в Phone-предпросмотре. Если ролик не загрузится, включится основной.</p>
      <div class="adm-row">
        <label class="adm-upload">
          Загрузить постер
          <input type="file" accept="image/*" onchange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) onUpload(file, (url) => { bg.posterUrl = url; onMutate(); });
          }} />
        </label>
        <input type="text" aria-label="URL постера" placeholder="Постер для видео" bind:value={bg.posterUrl} oninput={onMutate} />
      </div>
      {#if advanced}
        <div class="adm-grid2">
          <label>Прозрачность видео: {bg.videoOpacity}%
            <input type="range" min="10" max="100" step="5" bind:value={bg.videoOpacity} oninput={onMutate} />
          </label>
          <label class="chk"><input type="checkbox" bind:checked={bg.videoMuted} onchange={onMutate} /> Видео без звука</label>
        </div>
      {/if}
    {/if}
    <div class="adm-grid2">
      <label>Масштабирование
        <select bind:value={bg.fit} onchange={onMutate}>
          <option value="cover">Заполнить экран</option>
          <option value="contain">Уместить целиком</option>
        </select>
      </label>
      {#if advanced}
        <label>Размытие медиа: {bg.mediaBlur} px
          <input type="range" min="0" max="40" step="1" bind:value={bg.mediaBlur} oninput={onMutate} />
        </label>
      {/if}
    </div>
  {/if}
  {#if !usesMedia || advanced}
    <div class="adm-grid2">
      <label>{usesMedia ? 'Под видео или фото' : 'Цвет фона'}
        <input type="color" bind:value={bg.color1} oninput={onMutate} />
      </label>
      {#if bg.type !== 'solid'}
        <label>Второй цвет
          <input type="color" bind:value={bg.color2} oninput={onMutate} />
        </label>
      {/if}
    </div>
  {/if}
  {#if bg.type === 'linear' || bg.type === 'radial'}
    {#if bg.type === 'linear'}
      <label>Угол градиента: {bg.gradientAngle}°
        <input type="range" min="0" max="360" step="5" bind:value={bg.gradientAngle} oninput={onMutate} />
      </label>
    {/if}
    <div class="grad-presets">
      {#each GRADIENT_PRESETS as g}
        <button
          type="button"
          class="grad-btn"
          style:background={bg.type === 'linear' ? 'linear-gradient(' + g.angle + 'deg,' + g.color1 + ',' + g.color2 + ')' : 'radial-gradient(' + g.color2 + ',' + g.color1 + ')'}
          onclick={() => {
            bg.color1 = g.color1;
            bg.color2 = g.color2;
            if (bg.type === 'linear') bg.gradientAngle = g.angle;
            onMutate();
          }}
        >{g.name}</button>
      {/each}
    </div>
  {/if}
  <label>Затемнение: {bg.dim}%
    <input type="range" min="0" max="90" step="1" bind:value={bg.dim} oninput={onMutate} />
  </label>
  {#if advanced}
    <div class="adm-grid2">
      <label>Цвет подложки
        <input type="color" bind:value={bg.colorWash} oninput={onMutate} />
      </label>
      <label>Сила подложки: {bg.washStrength}%
        <input type="range" min="0" max="100" step="5" bind:value={bg.washStrength} oninput={onMutate} />
      </label>
    </div>
  {/if}
</div>

<div class="adm-group">
  <div class="adm-head-row">
    <h3>Заставка</h3>
    {#if splash.enabled}
      <button type="button" class="adm-btn" onclick={onPreviewSplash}>Показать заставку</button>
    {/if}
  </div>
  <label class="chk"><input type="checkbox" bind:checked={splash.enabled} onchange={onMutate} /> Экран входа по нажатию</label>
  {#if splash.enabled}
    <div class="adm-grid2">
      <label>Стиль
        <select bind:value={splash.style} onchange={onMutate}>
          <option value="blur-curtain">Матовое стекло</option>
          <option value="radial-dark">Затемнение</option>
          <option value="slit-curtain">Раздвижная шторка</option>
        </select>
      </label>
      <label>Задержка: {splash.countdownSec} с
        <input type="range" min="0" max="10" step="1" bind:value={splash.countdownSec} oninput={onMutate} />
      </label>
    </div>
    <label>Приглашение
      <input type="text" maxlength="60" bind:value={splash.text} oninput={onMutate} />
    </label>
    <label>Подпись
      <input type="text" maxlength="100" bind:value={splash.subtitle} oninput={onMutate} />
    </label>
  {/if}
</div>

<div class="adm-group">
  <h3>Курсор и звуки клика</h3>
  <label>Шлейф курсора
    <select bind:value={cursor.trail} onchange={onMutate}>
      <option value="none">Нет</option>
      <option value="sparkles">Звёздочки</option>
      <option value="dots">Точки</option>
      <option value="embers">Искры</option>
      <option value="rainbow">Радуга</option>
      <option value="bubbles">Пузырьки</option>
      <option value="hearts">Сердца</option>
      <option value="smoke">Дым</option>
      <option value="ring">Кольцо</option>
      <option value="ghost">Призрак</option>
      <option value="oneko-cat">Пиксельный кот</option>
    </select>
  </label>
  {#if cursor.trail !== 'none' && cursor.trail !== 'oneko-cat'}
    <div class="adm-grid2">
      <label>Скорость шлейфа
        <select bind:value={cursor.trailSpeed} onchange={onMutate}>
          <option value="slow">Медленно</option>
          <option value="normal">Обычно</option>
          <option value="fast">Быстро</option>
        </select>
      </label>
      {#if cursor.trail !== 'rainbow'}
        <label>Цвет шлейфа
          <input type="color" bind:value={cursor.trailColor} oninput={onMutate} />
        </label>
      {/if}
    </div>
  {/if}
  <div class="adm-grid2">
    <label>Звук клика
      <select bind:value={cursor.clickSound} onchange={onMutate}>
        <option value="none">Выкл</option>
        <option value="tap">Касание</option>
        <option value="click">Щелчок</option>
        <option value="pop">Хлопок</option>
        <option value="bubble">Пузырёк</option>
        <option value="blip">Сигнал</option>
        <option value="coin">Монета</option>
      </select>
    </label>
    {#if cursor.clickSound !== 'none'}
      <label>Громкость: {cursor.clickVolume}%
        <input type="range" min="0" max="100" step="5" bind:value={cursor.clickVolume} oninput={onMutate} />
      </label>
    {/if}
  </div>
  {#if cursor.clickSound !== 'none'}
    <div class="adm-row">
      <button type="button" class="adm-btn" disabled={!cursor.clickVolume} onclick={() => playClickSound(cursor.clickSound, cursor.clickVolume)}>Послушать звук</button>
    </div>
  {/if}
  {#if advanced}
    <label>Свой курсор (.png / .cur)
      <input type="text" placeholder="Адрес файла" bind:value={cursor.customUrl} oninput={onMutate} />
    </label>
  {/if}
</div>

<style>
  .count { color: #b7adce; font-size: .75rem; }
  .looks, .particle-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .looks button, .particle-grid button {
    border: 1px solid #ffffff1c; border-radius: 10px; cursor: pointer;
    color: #e5e3f0; transition: background-color .15s, border-color .15s;
  }
  .looks button:hover, .particle-grid button:hover { border-color: #bfb2f5; }
  .look {
    position: relative; display: flex; align-items: flex-end; justify-content: center;
    min-height: 76px; padding: 8px 4px; background: #101320; overflow: hidden;
  }
  .look span { z-index: 1; color: white; font-size: .78rem; font-weight: 600; text-shadow: 0 2px 6px #000; }
  .look::before { content: ''; position: absolute; inset: 0; }
  .look::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent 25%, #000000b3); }
  .aurora::before {
    background: radial-gradient(ellipse 75% 22% at 50% 50%, #62eac270, transparent),
      repeating-radial-gradient(ellipse 80% 130% at 64% -80%, #09182e 60%, #554dad 81%, #79ecd2 96%, #10273a 100%);
    transform: rotate(-16deg) scale(1.5); filter: blur(3px);
  }
  .sakura::before {
    background:
      radial-gradient(ellipse 5px 10px at 30% 23%, #ffdbd6, transparent),
      radial-gradient(ellipse 8px 5px at 71% 28%, #ffc0c9, transparent),
      radial-gradient(ellipse 6px 12px at 55% 40%, #ffe1d1, transparent),
      radial-gradient(ellipse 3px 6px at 24% 66%, #f989ad, transparent),
      radial-gradient(ellipse 100% 80% at 53% 0, #9d425e, #32132e);
    transform: rotate(18deg) scale(1.4);
  }
  .meteors::before {
    background:
      linear-gradient(146deg, transparent 37%, #cbe8ff 38%, transparent 39%) 10px 12px / 60% 48% no-repeat,
      linear-gradient(146deg, transparent 31%, #ffe3ff 32%, transparent 34%) 92% 21% / 48% 42% no-repeat,
      radial-gradient(1px 1px at 30% 40%, #fff, transparent) 0 0 / 19px 17px,
      radial-gradient(ellipse at 70% 21%, #604086, #10213f 74%);
  }
  .particle-grid button {
    min-height: 42px; display: flex; align-items: center; gap: 7px; padding: 5px 8px;
    background: #191925; color: #c9c7d9; font-size: .76rem; text-align: left;
  }
  .particle-grid svg { flex: 0 0 18px; width: 18px; height: 18px; color: #ada9cd; }
  .particle-grid [aria-pressed='true'] {
    background: #352957; border-color: #ac90ff; color: #f3edff; font-weight: 600;
  }
  .particle-grid [aria-pressed='true'] svg { color: #d7bcff; }
  .controls { margin-top: 5px; }
  .controls span { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px; }
  .controls b { color: #c4b5fd; font-variant-numeric: tabular-nums; }
  .colors label { flex-direction: row; align-items: center; gap: 8px; font: .8rem ui-monospace, monospace; text-transform: uppercase; }
  .adm-group .colors input[type="color"] { width: 46px; }
  .motion-hint { display: none; }
  @media (prefers-reduced-motion: reduce) { .motion-hint { display: block; } }
  @media (max-width: 430px), (min-width: 901px) and (max-width: 1150px) {
    .particle-grid button { flex-direction: column; justify-content: center; padding: 6px 3px; gap: 4px; text-align: center; font-size: .72rem; }
  }
  @media (max-width: 360px) {
    .particle-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .colors label { gap: 4px; font-size: .73rem; }
    .adm-group .colors input[type="color"] { width: 32px; }
  }
</style>
