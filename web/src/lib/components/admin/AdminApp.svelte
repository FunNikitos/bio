<script lang="ts">
  import { api } from '../../engine/apiClient';
  import { createDefaultProfile, normalizeProfile, type ProfileConfigV1 } from '../../schema/profile';
  import ProfileView from '../profile/ProfileView.svelte';
  import AdminProfileTab from './AdminProfileTab.svelte';
  import AdminLayoutTab from './AdminLayoutTab.svelte';
  import AdminEffectsTab, { particleKeywords } from './AdminEffectsTab.svelte';
  import AdminThemeTab from './AdminThemeTab.svelte';
  import AdminLinksAudioTab from './AdminLinksAudioTab.svelte';
  import AdminSettingsTab from './AdminSettingsTab.svelte';

  type TabId = 'profile' | 'layout' | 'effects' | 'theme' | 'links' | 'settings';

  let loading = $state(true);
  let authenticated = $state(false);
  let needsSetup = $state(false);
  let setupCode = $state('');
  let passwordInput = $state('');
  let authError = $state('');

  let draft = $state<ProfileConfigV1>(createDefaultProfile());
  let published = $state('');
  let saved = $state('');
  let snapshot = $state('');
  const unsaved = $derived(snapshot !== saved);
  const dirty = $derived(snapshot !== published);
  let busy = $state(false);
  let previewOpen = $state(false);
  let compact = $state(window.matchMedia('(max-width: 900px)').matches);
  let previewSplash = $state(false);
  let previewSource = $state<'draft' | 'published'>('draft');
  const previewProfile: ProfileConfigV1 = $derived(
    previewSource === 'published' && published ? JSON.parse(published) : draft
  );
  let previewRun = $state(0);
  let tabPanel = $state<HTMLDivElement | null>(null);
  let analytics = $state<{ views: number; likes: number; clicksByLink: Record<string, number> }>({
    views: 0,
    likes: 0,
    clicksByLink: {}
  });

  let undoStack = $state.raw<string[]>([]);
  let redoStack = $state.raw<string[]>([]);
  let activeTab = $state<TabId>('profile');
  let advanced = $state(true);
  let previewDevice = $state<'desktop' | 'phone'>('desktop');
  let searchQuery = $state('');
  let statusMsg = $state('');
  let editTarget: EventTarget | null = null;
  let lastEdit = 0;

  const TABS: Array<{ id: TabId; label: string; icon: string; keywords: string }> = [
    { id: 'profile', label: 'Профиль', icon: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2', keywords: 'имя аватар баннер бейджи теги bio uid статус' },
    { id: 'layout', label: 'Макет', icon: 'M3 4h18v16H3zM3 10h18M10 10v10', keywords: 'карточка раскладка стекло размытие радиус 3d наклон tilt вход углы терминал секции' },
    { id: 'effects', label: 'Эффекты', icon: 'M10 5q0 8-7 8 7 0 7 8 0-8 7-8-7 0-7-8M18 2v7m-3.5-3.5h7M19 16v4m-2-2h4', keywords: 'фон видео градиент частицы вход заставка splash шлейф курсор звук ' + particleKeywords },
    { id: 'theme', label: 'Темы', icon: 'M13 21a9 9 0 1 1 8-10q0 3-3 3h-3q-3 0-1 4c1 2 0 3-1 3ZM7 11h.5M10 7h.5M15 7h.5M17 10h.5', keywords: 'скины пресеты палитра цвет шрифт текст имя печатная машинка glitch wave блеск' },
    { id: 'links', label: 'Контент', icon: 'M10 14a5 5 0 0 1 0-7l3-3a5 5 0 0 1 7 7l-2 2M14 10a5 5 0 0 1 0 7l-3 3a5 5 0 1 1-7-7l2-2', keywords: 'ссылки аудио блоки соцсети музыка плеер лирика часы setup игры discord faq' },
    { id: 'settings', label: 'Настройки', icon: 'M4 7h6m4 0h6M4 17h10m4 0h2M10 5h4v4h-4zM14 15h4v4h-4z', keywords: 'аналитика просмотры трекер seo пароль импорт экспорт json бэкап' }
  ];

  function openTab(id: TabId) {
    activeTab = id;
    searchQuery = '';
    if (tabPanel) tabPanel.scrollTop = 0;
  }

  $effect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const update = () => {
      compact = media.matches;
      if (compact && !previewOpen) previewSplash = false;
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });

  function togglePreview() {
    previewOpen = !previewOpen;
    if (!previewOpen) previewSplash = false;
  }

  function replay() {
    previewSplash = true;
    previewRun++;
    if (compact) previewOpen = true;
  }

  function setPreviewSource(source: 'draft' | 'published') {
    if (source === previewSource) return;
    previewSource = source;
    previewSplash = false;
    previewRun++;
  }

  function replayDraft() {
    setPreviewSource('draft');
    replay();
  }

  async function loadState() {
    loading = true;
    try {
      const state = await api.getAdminState();
      authenticated = state.authenticated;
      needsSetup = state.needsSetup;
      if (state.authenticated && state.draft) {
        draft = normalizeProfile(state.draft);
        published = state.published ? JSON.stringify(normalizeProfile(state.published)) : '';
        saved = snapshot = JSON.stringify(draft);
        undoStack = [];
        redoStack = [];
        editTarget = null;
        previewRun = 0;
        previewOpen = false;
        previewSplash = false;
        previewSource = 'draft';
        analytics = state.analytics ?? analytics;
      }
    } catch (err) {
      statusMsg = err instanceof Error ? err.message : 'Ошибка загрузки';
    } finally {
      loading = false;
    }
  }

  $effect(() => { void loadState(); });

  function notify(msg: string) {
    statusMsg = msg;
    window.setTimeout(() => { if (statusMsg === msg) statusMsg = ''; }, 3500);
  }

  // Keep the previous serialized draft independent of Svelte's mutable proxies.
  // oninput runs before bind:value writes, so record the new value after dispatch.
  function handleMutate(event?: Event) {
    const field = event?.type === 'input' ? event.currentTarget : null;
    queueMicrotask(() => {
      const next = JSON.stringify(draft);
      if (next === snapshot) return;
      const now = performance.now();
      if (!field || field !== editTarget || now - lastEdit > 700) {
        undoStack = [...undoStack.slice(-23), snapshot];
      }
      editTarget = field;
      lastEdit = now;
      redoStack = [];
      snapshot = next;
    });
  }

  function applyPreset(next: ProfileConfigV1) {
    draft = next;
    handleMutate();
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack = [...redoStack, snapshot];
    snapshot = undoStack[undoStack.length - 1];
    undoStack = undoStack.slice(0, -1);
    editTarget = null;
    draft = JSON.parse(snapshot);
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack = [...undoStack, snapshot];
    snapshot = redoStack[redoStack.length - 1];
    redoStack = redoStack.slice(0, -1);
    editTarget = null;
    draft = JSON.parse(snapshot);
  }

  async function handleAuth(e: Event) {
    e.preventDefault();
    authError = '';
    try {
      if (needsSetup) {
        await api.setupOwner(setupCode, passwordInput);
      } else {
        await api.login(passwordInput);
      }
      passwordInput = '';
      await loadState();
    } catch (err) {
      authError = err instanceof Error ? err.message : 'Ошибка входа';
    }
  }

  async function saveDraft() {
    if (busy) return;
    busy = true;
    editTarget = null;
    try {
      const res = await api.saveDraft(draft);
      // Do not replace newer local edits that arrived while saving.
      saved = JSON.stringify(normalizeProfile(res.draft));
      notify('Черновик сохранён');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось сохранить');
    } finally {
      busy = false;
    }
  }

  async function publishProfile() {
    if (busy) return;
    busy = true;
    editTarget = null;
    try {
      const res = await api.saveDraft(draft);
      saved = JSON.stringify(normalizeProfile(res.draft));
      published = JSON.stringify(normalizeProfile((await api.publish()).published));
      notify('Профиль опубликован');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Не удалось опубликовать');
    } finally {
      busy = false;
    }
  }

  async function handleUpload(file: File, apply: (url: string) => void) {
    try {
      const res = await api.uploadFile(file);
      apply(res.url);
      notify(`Загружено: ${res.name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Ошибка загрузки файла');
    }
  }

  async function handleImportJson(text: string) {
    if (busy) return;
    busy = true;
    try {
      const parsed = JSON.parse(text);
      const res = await api.importConfig(parsed);
      applyPreset(normalizeProfile(res.draft));
      saved = JSON.stringify(draft);
      notify('Конфиг импортирован в черновик');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Некорректный JSON');
    } finally {
      busy = false;
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bio-${draft.identity.username || 'profile'}.v1.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredTabs = $derived(
    searchQuery.trim()
      ? TABS.filter((t) => `${t.label} ${t.keywords}`.toLowerCase().includes(searchQuery.trim().toLowerCase()))
      : TABS
  );
</script>

{#if loading}
  <div class="auth-screen"><p>Загрузка редактора...</p></div>
{:else if !authenticated}
  <div class="auth-screen">
    <form class="auth-card" onsubmit={handleAuth}>
      <h1>{needsSetup ? 'Первичная настройка bio' : 'Вход в редактор /admin'}</h1>
      <p class="auth-sub">
        {needsSetup
          ? 'Введите одноразовый код из терминала сервера и задайте пароль владельца.'
          : 'Введите пароль владельца этого сервера.'}
      </p>
      {#if needsSetup}
        <label>Код установки из терминала
          <input type="text" required bind:value={setupCode} placeholder="Например: BIO-..." />
        </label>
      {/if}
      <label>Пароль владельца
        <input type="password" required minlength="6" bind:value={passwordInput} placeholder="Минимум 6 символов" />
      </label>
      {#if authError}
        <p class="auth-err">{authError}</p>
      {/if}
      <button type="submit" class="primary-btn">{needsSetup ? 'Создать владельца' : 'Войти'}</button>
      <a href="/" class="back-link">← На публичную страницу</a>
    </form>
  </div>
{:else}
  <div class="studio">
    <header class="studio-top">
      <div class="top-left">
        <strong class="studio-logo">bio<span>.</span></strong>
        <span class="state-pill" class:is-dirty={dirty || unsaved}>
          {unsaved ? 'Не сохранено' : dirty ? 'Черновик' : 'Опубликовано'}
        </span>
        <button type="button" class="ghost-btn mobile-toggle" onclick={togglePreview}>
          {previewOpen ? 'Редактор' : 'Просмотр'}
        </button>
        <a href="/" target="_blank" rel="noopener" class="ghost-btn icon-btn" aria-label="Открыть профиль" title="Открыть опубликованный профиль">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7M21 3 10 14M10 5H4v15h15v-6"/></svg>
        </a>
        <button type="button" class="ghost-btn icon-btn" title="Выйти" aria-label="Выйти" disabled={busy} onclick={async () => {
          if (unsaved && !window.confirm('Выйти без сохранения изменений?')) return;
          await api.logout();
          await loadState();
        }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H4v16h6M8 12h13m-5-5 5 5-5 5"/></svg>
        </button>
      </div>
      <div class="top-actions">
        <button type="button" class="ghost-btn icon-btn" aria-label="Отменить" title="Отменить" onclick={undo} disabled={!undoStack.length}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 4-5 5 5 5M3 9h12a5 5 0 0 1 0 10H9"/></svg>
        </button>
        <button type="button" class="ghost-btn icon-btn" aria-label="Повторить" title="Повторить" onclick={redo} disabled={!redoStack.length}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16 4 5 5-5 5m5-5H9a5 5 0 0 0 0 10h6"/></svg>
        </button>
        <button type="button" class="ghost-btn save" aria-label="Сохранить черновик" disabled={busy} onclick={saveDraft}>Сохранить<span>&nbsp;черновик</span></button>
        <button type="button" class="primary-btn" disabled={busy} onclick={publishProfile}>Опубликовать</button>
      </div>
    </header>
    {#if statusMsg}<span class="top-status" role="status">{statusMsg}</span>{/if}
    <div class="studio-body" class:show-preview={previewOpen}>
      <aside class="studio-sidebar">
        <div class="search-bar">
          <input type="search" aria-label="Поиск по разделам" placeholder="Поиск по разделам" bind:value={searchQuery}
            onkeydown={(e) => {
              if (e.key === 'Enter' && filteredTabs[0]) openTab(filteredTabs[0].id);
              if (e.key === 'Escape') searchQuery = '';
            }}
          />
          <button type="button" class="ghost-btn" aria-pressed={advanced} title="Переключить режим редактора" onclick={() => { advanced = !advanced; }}>
            {advanced ? 'Расширенный' : 'Простой'}
          </button>
        </div>
        <nav class="tab-nav" aria-label="Разделы редактора">
          {#each filteredTabs as tab (tab.id)}
            <button type="button" class="tab-btn" class:active={activeTab === tab.id}
              aria-pressed={activeTab === tab.id} onclick={() => openTab(tab.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={tab.icon}/></svg>
              {tab.label}
            </button>
          {:else}
            <p class="adm-hint">Раздел не найден. Попробуйте «снег» или «шрифт».</p>
          {/each}
        </nav>

        <div class="tab-panel" bind:this={tabPanel}>
          {#if activeTab === 'profile'}
            <AdminProfileTab bind:draft {advanced} onUpload={handleUpload} onMutate={handleMutate} />
          {:else if activeTab === 'layout'}
            <AdminLayoutTab bind:draft {advanced} onMutate={handleMutate} />
          {:else if activeTab === 'effects'}
            <AdminEffectsTab bind:draft {advanced} onPreviewSplash={replayDraft} onUpload={handleUpload} onMutate={handleMutate} />
          {:else if activeTab === 'theme'}
            <AdminThemeTab bind:draft {advanced} onApplyPreset={applyPreset} onUpload={handleUpload} onMutate={handleMutate} />
          {:else if activeTab === 'links'}
            <AdminLinksAudioTab bind:draft {advanced} onUpload={handleUpload} onMutate={handleMutate} />
          {:else if activeTab === 'settings'}
            <AdminSettingsTab
              bind:draft
              {analytics}
              onMutate={handleMutate}
              onImportJson={handleImportJson}
              onExportJson={exportJson}
              onResetDefault={() => applyPreset(createDefaultProfile())}
            />
          {/if}
        </div>
      </aside>

      <section class="studio-preview" aria-label="Предпросмотр профиля">
        <div class="preview-toolbar">
          {#if published}
            <div class="device-switch preview-source" role="group" aria-label="Версия для предпросмотра">
              <button type="button" class:active={previewSource === 'draft'} aria-pressed={previewSource === 'draft'} onclick={() => setPreviewSource('draft')}>Черновик</button>
              <button type="button" class:active={previewSource === 'published'} aria-pressed={previewSource === 'published'} onclick={() => setPreviewSource('published')}>Опубликованная</button>
            </div>
          {:else}
            <span>Предпросмотр</span>
          {/if}
          <div class="device-switch">
            <button type="button" class:active={previewDevice === 'desktop'} aria-pressed={previewDevice === 'desktop'} onclick={() => { previewDevice = 'desktop'; }}>Desktop</button>
            <button type="button" class:active={previewDevice === 'phone'} aria-pressed={previewDevice === 'phone'} onclick={() => { previewDevice = 'phone'; }}>Phone (390px)</button>
            <button type="button" title="Повторить анимацию входа" aria-label="Повторить анимацию входа" onclick={replay}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" /></svg>
            </button>
          </div>
        </div>
        <div class="preview-frame" class:is-phone={previewDevice === 'phone'}>
          {#if !compact || previewOpen}
            {#key previewRun}
              <div class="preview-scroll">
                <ProfileView profile={previewProfile} views={analytics.views} likes={analytics.likes} isPreview={true} {previewSplash} />
              </div>
            {/key}
          {/if}
        </div>
      </section>
    </div>
  </div>
{/if}

<style>
  .auth-screen { min-height: 100vh; display: grid; place-items: center; background: #07070c; padding: 20px; }
  .auth-card { width: min(100%, 400px); background: #10101a; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 20px; padding: 26px; display: flex; flex-direction: column; gap: 14px; }
  .auth-card h1 { margin: 0; font-size: 1.35rem; }
  .auth-sub { margin: 0; font-size: 0.88rem; color: #94a3b8; }
  .auth-card label { display: flex; flex-direction: column; gap: 6px; font-size: 0.85rem; }
  .auth-card input { padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, 0.16); background: #07070c; }
  .auth-err { margin: 0; color: #fda4af; font-size: 0.86rem; }
  .back-link { text-align: center; color: #94a3b8; font-size: 0.85rem; text-decoration: none; }

  .studio {
    display: flex; flex-direction: column; height: 100vh; height: 100dvh;
    background: #0c0c13; color: #f8fafc; accent-color: #9f82fc;
  }
  .studio-top, .top-left, .top-actions, .search-bar, .preview-toolbar, .device-switch {
    display: flex; align-items: center; gap: 8px;
  }
  .studio-top {
    justify-content: space-between; padding: 12px 20px;
    background: #101019; border-bottom: 1px solid #ffffff14;
  }
  .studio-logo { font-size: 1.6rem; font-weight: 850; letter-spacing: -.075em; margin-right: 4px; }
  .studio-logo span { color: #b199ff; }
  .state-pill { font-size: .75rem; color: #86efca; margin-right: 8px; }
  .state-pill::before { content: ''; display: inline-block; vertical-align: 2px; margin-right: 6px; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .state-pill.is-dirty { color: #fcd59a; }
  .top-status {
    position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 20;
    max-width: calc(100% - 24px); width: max-content; overflow-wrap: anywhere;
    border-radius: 12px; background: #262038; color: #f2ecff;
    border: 1px solid #b399f966; padding: 10px 16px; font-size: .85rem;
    pointer-events: none; box-shadow: 0 8px 30px #04030b80;
  }
  .studio-top svg, .tab-btn svg, .device-switch svg {
    display: block; width: 17px; height: 17px; flex-shrink: 0;
    stroke-width: 1.7; stroke: currentColor; fill: none; stroke-linecap: round; stroke-linejoin: round;
  }
  .primary-btn, .ghost-btn, .tab-btn, .device-switch button {
    background: #ffffff06; color: #d3d1e5; border: 1px solid #ffffff20;
    border-radius: 10px; padding: 8px 13px; font-size: .83rem; cursor: pointer;
    min-height: 38px; font-weight: 500; text-decoration: none;
  }
  .primary-btn { background: #7147dc; color: #fff; font-weight: 650; border-color: #a78bf199; }
  .primary-btn:hover:not(:disabled) { background: #8056e7; }
  .ghost-btn:hover:not(:disabled), .tab-btn:hover, .device-switch button:hover { background: #ffffff10; color: white; }
  .icon-btn { display: grid; place-items: center; width: 38px; padding: 0; }
  .top-left .icon-btn { width: 32px; border-color: transparent; background: transparent; }
  .ghost-btn:disabled, .primary-btn:disabled { opacity: .43; cursor: not-allowed; }
  .mobile-toggle { display: none; }
  .studio-body { flex: 1; display: grid; grid-template-columns: clamp(410px, 35%, 525px) minmax(0, 1fr); min-height: 0; }
  .studio-sidebar, .studio-preview { display: flex; flex-direction: column; min-height: 0; min-width: 0; }
  .studio-sidebar { border-right: 1px solid #ffffff16; background: #101019; }
  .search-bar { padding: 15px 16px 10px; }
  .search-bar input { min-width: 0; flex: 1; padding: 9px 12px; border-radius: 10px; border: 1px solid #ffffff1f; background: #0a0a11; font-size: .85rem; }
  .search-bar input::placeholder { color: #a19fb6; }
  .search-bar button { font-size: .78rem; min-width: 112px; }
  .search-bar button[aria-pressed='true'] { color: #c9bcff; }
  .tab-nav { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; padding: 0 16px 14px; border-bottom: 1px solid #ffffff10; }
  .tab-nav p { grid-column: 1 / -1; }
  .tab-btn {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    border-color: transparent; background: transparent; color: #b2b1c7;
    font-size: .81rem; padding: 7px 4px;
  }
  .tab-btn.active { background: #2e244e; border-color: #a788f242; color: #dccfff; font-weight: 650; }
  .tab-panel {
    flex: 1; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #4a465d transparent;
    padding: 16px; display: flex; flex-direction: column; gap: 14px; background: #0d0d15;
  }
  .studio-preview {
    background: radial-gradient(#ffffff0e 1px, transparent 1px) 0 0/16px 16px, #090910;
    padding: 12px 18px 18px; gap: 10px;
  }
  .preview-toolbar { flex-wrap: wrap; justify-content: space-between; font-size: .85rem; color: #b3b0c9; }
  .device-switch { gap: 4px; }
  .preview-source { border-color: #3a3150; }
  .device-switch button { padding: 5px 10px; min-height: 34px; font-size: .76rem; border-color: transparent; background: transparent; }
  .device-switch button.active { background: #242332; border-color: #ffffff1c; color: #fff; }
  .preview-frame {
    flex: 1; min-height: 0; border-radius: 16px; border: 1px solid #ffffff24;
    overflow: hidden; margin: 0 auto; width: 100%; max-width: 100%; transition: width .2s ease;
    box-shadow: 0 16px 56px #0006;
  }
  .preview-frame.is-phone { width: 392px; border-radius: 25px; }
  .preview-scroll { width: 100%; height: 100%; overflow-y: auto; transform: translateZ(0); }
  @media (prefers-reduced-motion: reduce) { .preview-frame { transition: none; } }
  @media (max-width: 900px) {
    .studio-top { padding: 8px 12px; flex-wrap: wrap; gap: 5px; }
    .mobile-toggle { display: block; color: #e2d9ff; background: #332652; margin-left: auto; }
    .top-actions, .top-left { flex-grow: 1; }
    .top-actions { justify-content: flex-end; }
    .studio-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
    .studio-sidebar { border: 0; }
    .studio-body:not(.show-preview) .studio-preview, .show-preview .studio-sidebar { display: none; }
    .search-bar { padding: 10px 12px 8px; }
    .tab-nav { padding: 0 12px 9px; gap: 4px; }
    .tab-panel { padding: 12px 12px max(16px, env(safe-area-inset-bottom)); }
    .studio-preview { padding: 6px; }
  }
  @media (max-width: 760px) {
    .top-actions { width: 100%; }
    .top-actions .save, .top-actions .primary-btn { flex: 1; }
    .top-actions button { padding-inline: 5px; }
    .top-actions .save span { display: none; }
    .studio-top { flex-direction: column; align-items: stretch; }
    .top-left, .top-actions { gap: 5px; }
  }
  @media (max-width: 460px) {
    .studio-logo { font-size: 1.4rem; }
    .state-pill { margin-right: 0; font-size: .7rem; }
    .studio-preview { padding: 0 0 max(env(safe-area-inset-bottom), 1px); }
    .preview-toolbar { padding: 5px 10px 0; justify-content: center; }
    .preview-toolbar span { display: none; }
    .tab-btn { gap: 5px; font-size: .75rem; }
    .studio-top button { font-size: .77rem; }
    .studio-top .icon-btn { width: 34px; }
    .studio-top .mobile-toggle { padding-inline: 8px; }
  }
  @media (max-width: 360px) {
    .tab-btn svg { display: none; }
    .top-left .icon-btn { width: 26px; }
    .studio-top { padding-inline: 6px; }
    .studio-top button { font-size: .72rem; }
  }
  @media (max-height: 520px) {
    .studio-sidebar { overflow-y: auto; }
    .tab-panel { flex: none; overflow: visible; }
  }

  /* Shared form classes inside tab components */
  :global(.adm-group) { background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 11px; }
  :global(.adm-group h3) { margin: 0; font-size: 0.96rem; color: #e2e8f0; }
  :global(.adm-group label) { display: flex; flex-direction: column; gap: 5px; font-size: 0.8rem; color: #cbd5e1; }
  :global(.adm-group input[type="text"]),
  :global(.adm-group input[type="number"]),
  :global(.adm-group select),
  :global(.adm-group textarea) { width: 100%; padding: 7px 10px; border-radius: 9px; border: 1px solid rgba(255, 255, 255, 0.14); background: #131320; font-size: 0.84rem; }
  :global(.adm-group input[type="range"]) { width: 100%; accent-color: #8b5cf6; }
  :global(.adm-group input[type="color"]) { width: 100%; height: 32px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.18); background: transparent; padding: 2px; cursor: pointer; }
  :global(.adm-grid2) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  :global(.adm-grid3) { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  :global(.adm-grid4) { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  :global(.adm-checks) { display: flex; flex-wrap: wrap; gap: 10px; }
  :global(.adm-group label.chk) { flex-direction: row; align-items: center; gap: 6px; cursor: pointer; }
  :global(.adm-row) { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  :global(.adm-head-row) { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  :global(.adm-btn), :global(.adm-upload) { padding: 6px 12px; border-radius: 9px; border: 1px solid rgba(139, 92, 246, 0.45); background: rgba(139, 92, 246, 0.16); color: #ddd6fe; font-size: 0.8rem; cursor: pointer; max-width: 100%; white-space: normal; }
  :global(.adm-upload) { position: relative; }
  :global(.adm-upload:focus-within) { outline: 2px solid #ae96ff; outline-offset: 3px; }
  :global(.adm-upload input[type="file"]) { position: absolute; width: 1px; height: 1px; opacity: 0; }
  :global(.adm-group input), :global(.adm-group select), :global(.adm-group textarea), :global(.adm-group label) { min-width: 0; }
  :global(.adm-row > input[type="text"]) { flex: 1 1 130px; }
  :global(.adm-group input[type="range"]) { margin-inline: 0; }
  :global(.adm-group .adm-btn:disabled) { opacity: .45; cursor: not-allowed; }
  :global(.adm-group .adm-btn:hover:not(:disabled)), :global(.skin-card:hover) { border-color: #b7a5f4; }
  :global(.tag-chip) { overflow-wrap: anywhere; max-width: 100%; }
  :global(.adm-group .link-item-top) { flex-wrap: wrap; }
  :global(.adm-group .link-item-top select) { flex: 1 1 100px; }
  @media (max-width: 460px) {
    :global(.adm-group .adm-grid3), :global(.adm-group .adm-grid4) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    :global(.adm-group .adm-grid3 > :last-child:nth-child(odd)) { grid-column: 1 / -1; }
    :global(.adm-group .adm-grid2 > .adm-grid2) { grid-template-columns: 1fr; }
    :global(.adm-group .adm-head-row) { flex-wrap: wrap; }
  }
  :global(.adm-del) { padding: 4px 9px; border-radius: 8px; border: 1px solid rgba(244, 63, 94, 0.4); background: rgba(244, 63, 94, 0.14); color: #fda4af; cursor: pointer; }
  :global(.adm-mini) { padding: 4px 8px; border-radius: 7px; border: 1px solid rgba(255, 255, 255, 0.14); background: rgba(255, 255, 255, 0.06); cursor: pointer; font-size: 0.78rem; }
  :global(.tag-row) { display: flex; gap: 8px; }
  :global(.tag-pills) { display: flex; flex-wrap: wrap; gap: 6px; }
  :global(.tag-chip) { padding: 4px 10px; border-radius: 999px; background: rgba(139, 92, 246, 0.2); border: 1px solid rgba(139, 92, 246, 0.4); cursor: pointer; font-size: 0.78rem; }
  :global(.skins-grid) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  :global(.skin-card) { text-align: left; padding: 10px; border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.12); background: rgba(255, 255, 255, 0.03); display: flex; flex-direction: column; gap: 3px; cursor: pointer; }
  :global(.skin-card.active) { border-color: #8b5cf6; background: rgba(139, 92, 246, 0.16); }
  :global(.skin-card span) { font-size: 0.76rem; color: #94a3b8; }
  :global(.skin-card small) { font-size: 0.7rem; color: #a78bfa; }
  :global(.swatch-row) { display: flex; flex-wrap: wrap; gap: 7px; }
  :global(.swatch-dot) { width: 22px; height: 22px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.3); cursor: pointer; padding: 0; }
  :global(.grad-presets) { display: flex; flex-wrap: wrap; gap: 6px; }
  :global(.grad-btn) { padding: 5px 10px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.2); font-size: 0.75rem; cursor: pointer; color: #fff; }
  :global(.link-editor-list), :global(.badge-list) { display: flex; flex-direction: column; gap: 8px; }
  :global(.link-item-card) { padding: 10px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, 0.1); background: rgba(0, 0, 0, 0.25); display: flex; flex-direction: column; gap: 8px; }
  :global(.link-item-top), :global(.badge-row) { display: flex; align-items: center; gap: 6px; }
  :global(.block-add-bar) { display: flex; flex-wrap: wrap; gap: 6px; }
  :global(.stats-grid) { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  :global(.stat-box) { padding: 10px; border-radius: 10px; background: rgba(255, 255, 255, 0.04); display: flex; flex-direction: column; gap: 3px; }
  :global(.stat-box span) { font-size: 0.74rem; color: #94a3b8; }
  :global(.stat-box strong) { font-size: 1.25rem; color: #c4b5fd; }
  :global(.adm-hint) { margin: 0; font-size: 0.8rem; color: #94a3b8; }
</style>
