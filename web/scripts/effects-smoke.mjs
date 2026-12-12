// Run after 'npm run build' with Playwright, Chromium and FFmpeg (optional dev tools).
// node web/scripts/effects-smoke.mjs   [CHROMIUM_PATH can select a local browser]
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBioApp } from '../../server/app.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const distDir = process.env.BIO_TEST_DIST || fileURLToPath(new URL('../dist/', import.meta.url));
await access(join(distDir, 'index.html'));
const dataDir = await mkdtemp(join(tmpdir(), 'bio-effects-'));
const setupToken = randomUUID();
const { server, store } = await createBioApp({ dataDir, distDir, setupToken });
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const hdClip = '/uploads/test-wide.mp4';
const mobileClip = '/uploads/test-narrow.mp4';
const testTone = '/uploads/test-tone.wav';
const fixtureName = 'Media Test';
let browser;
const errors = [];

async function pageAt(viewport, reducedMotion = 'no-preference', hasTouch = false) {
  const page = await browser.newPage({ viewport, reducedMotion, hasTouch, serviceWorkers: 'block' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
  return page;
}

async function assertFits(page, view) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, view + ': horizontal overflow by ' + overflow + 'px');
}

async function canvasReady(page) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.bio-fx-canvas');
    if (!canvas || canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) return false;
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) return true;
    return false;
  }, null, { polling: 120 });
}

async function save(admin, publish) {
  const endpoint = publish ? 'publish' : 'draft';
  const response = admin.waitForResponse(r => r.url() === origin + '/api/admin/' + endpoint);
  await admin.getByRole('button', { name: publish ? /Опубликовать/ : /Сохранить черновик/ }).click();
  const result = await response;
  assert.equal(result.status(), 200);
  const body = await result.json();
  return publish ? body.published : body.draft;
}

async function openFixture(viewport, motion = 'no-preference', breakMobile = false) {
  const page = await pageAt(viewport, motion);
  const clips = new Set();
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.endsWith('.mp4')) clips.add(path);
  });
  if (breakMobile) {
    await page.route(origin + mobileClip, route => route.fulfill({ contentType: 'video/mp4', body: 'invalid' }));
  }
  await page.goto(origin);
  const enter = page.locator('.splash-trigger');
  await enter.waitFor();
  await page.waitForLoadState('networkidle');
  assert.equal(clips.size, 0, 'video fetched before the welcome screen was dismissed');
  assert.equal(await page.locator('.bio-name').count(), 0);
  await enter.click();
  await page.locator('.bio-splash').waitFor({ state: 'detached' });
  await page.locator('.bio-name').waitFor();
  assert.equal((await page.locator('.bio-name').textContent()).trim(), fixtureName);
  await assertFits(page, 'public ' + viewport.width);
  if (motion === 'reduce') {
    assert.equal(clips.size, 0, 'video fetched despite reduced motion');
  } else {
    const expected = viewport.width <= 600 && !breakMobile ? mobileClip : hdClip;
    await expectVideo(page, expected);
    assert.deepEqual([...clips], breakMobile ? [mobileClip, hdClip] : [expected]);
  }
  return page;
}

async function exerciseMedia(viewport) {
  const page = await openFixture(viewport);
  await canvasReady(page);
  await page.waitForFunction(() => ['audio', 'video'].every(tag => {
    const media = document.querySelector(tag);
    return media && !media.paused && media.currentTime > 0;
  }));
  await expectSpectrum(page, '.viz-wave span');
  await page.locator('.video-toggle').click();
  await page.waitForFunction(() => document.querySelector('video').paused);
  assert.equal(await page.locator('audio').evaluate(audio => audio.paused), false);
  await page.locator('.play-main').click();
  await page.waitForFunction(() => document.querySelector('audio').paused);
  await page.locator('.play-main').click();
  await page.waitForFunction(() => !document.querySelector('audio').paused);
  assert.equal(await page.locator('video').evaluate(video => video.paused), true);
  await page.locator('.video-toggle').click();
  await page.waitForFunction(() => !document.querySelector('video').paused);
  await page.locator('.play-main').click();
  await page.waitForFunction(() => document.querySelector('audio').paused);
  assert.equal(await page.locator('video').evaluate(video => video.paused), false);
  await page.close();
  console.log('Media fixture: entry, motion and independent media pause at ' + viewport.width);
}

async function layoutParity(admin) {
  await admin.locator('.tab-btn').filter({ hasText: /Макет/ }).click();
  const layout = admin.getByLabel('Раскладка (Layout)');
  const phoneButton = admin.getByRole('button', { name: /Phone/ });
  const desktopButton = admin.getByRole('button', { name: /Desktop/ });
  for (const [id, selector] of [['cinematic-split', '.bio-split-grid'], ['bento', '.blocks-wrap.is-bento']]) {
    await layout.selectOption(id);
    const columns = page => page.locator(selector).evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(await columns(admin), 2, id + ' desktop');
    await phoneButton.click();
    await admin.waitForFunction(() => document.querySelector('.bio-root').clientWidth === 390);
    await canvasReady(admin);
    assert.equal(await columns(admin), 1, id + ' preview');
    await save(admin, true);
    const page = await openFixture(phone);
    assert.equal(await columns(page), 1, id + ' published');
    const cardWidth = p => p.locator('.bio-card').evaluate(el => el.offsetWidth);
    assert.equal(await cardWidth(admin), await cardWidth(page), id + ' phone card widths differ');
    await page.close();
    await desktopButton.click();
    await admin.waitForFunction(() => document.querySelector('.bio-root').clientWidth > 820);
    await canvasReady(admin);
    console.log(id + ': desktop 2 columns, preview and published 1 column at 390px');
  }
  await layout.selectOption('classic');
}

async function effects(admin) {
  await admin.locator('.tab-btn').filter({ hasText: /Эффекты/ }).click();
  const selected = admin.locator('[data-effect][aria-pressed=true]');
  await admin.locator('[data-effect=none]').click();
  await admin.locator('.bio-fx-canvas').waitFor({ state: 'detached' });
  const sceneIds = [
    'snow', 'rain', 'diagonal-rain', 'stars', 'embers', 'fireflies', 'matrix',
    'sakura', 'bubbles', 'confetti', 'geometric', 'aurora', 'meteors', 'bokeh',
    'ribbons', 'ripples', 'prisms'
  ];
  for (const id of sceneIds) {
    await admin.locator('[data-effect="' + id + '"]').click();
    assert.equal(await selected.getAttribute('data-effect'), id);
    await canvasReady(admin);
  }
  console.log('17 scenes enabled and painted, off removes canvas');
  await admin.getByRole('button', { name: 'Полярная ночь' }).click();
  assert.equal(await selected.getAttribute('data-effect'), 'aurora');
  assert.equal(await admin.locator('[data-property=particleSpeed]').inputValue(), '0.6');
  await admin.locator('[data-effect=prisms]').click();
  const slider = admin.locator('[data-property="particleIntensity"]');
  const before = await slider.inputValue();
  await slider.press('ArrowRight');
  const after = await slider.inputValue();
  assert.notEqual(after, before);
  await admin.getByRole('button', { name: 'Отменить', exact: true }).click();
  assert.equal(await slider.inputValue(), before);
  await admin.getByRole('button', { name: 'Повторить', exact: true }).click();
  assert.equal(await slider.inputValue(), after);
  await admin.getByRole('button', { name: 'Показать заставку' }).click();
  await admin.locator('.splash-trigger').click();
  await admin.locator('.bio-splash').waitFor({ state: 'detached' });
  const draft = await save(admin, false);
  assert.equal(draft.effects.background.mediaUrl, hdClip);
  assert.equal(draft.audio.tracks[0].url, testTone);
  assert.equal(draft.effects.background.particleSpeed, 0.6);
  assert.equal(draft.effects.background.particleEffect, 'prisms');
  const publicState = await (await admin.request.get(origin + '/api/public/profile')).json();
  assert.equal(publicState.profile.effects.background.particleEffect, 'snow');
  const published = await save(admin, true);
  assert.equal(published.effects.background.particleEffect, 'prisms');
  assert.equal(published.effects.background.particleIntensity, Number(after));
  const liveState = await (await admin.request.get(origin + '/api/public/profile')).json();
  assert.equal(liveState.profile.effects.background.particleEffect, 'prisms');
  const live = await openFixture(phone);
  await canvasReady(live);
  await live.emulateMedia({ reducedMotion: 'reduce' });
  await live.locator('.bio-fx-canvas').waitFor({ state: 'detached' });
  await live.emulateMedia({ reducedMotion: 'no-preference' });
  await canvasReady(live);
  await live.close();
  console.log('New effects, undo/redo, isolated draft, publish, and live motion changes');
}

async function expectVideo(page, path) {
  await page.waitForFunction(expected => {
    const video = document.querySelector('video');
    return video?.currentSrc && new URL(video.currentSrc).pathname === expected && video.videoWidth > 0;
  }, path);
}

// Compare the rendered geometry, not an animation class or a player flag.
async function expectSpectrum(page, selector, moving = true) {
  const shape = sel => Array.from(document.querySelectorAll(sel), el => el.getAttribute('y2') ?? el.style.height).join(',');
  await page.locator(selector).first().waitFor({ state: 'attached' });
  if (!moving && selector === '.av-spectrum line') {
    // The media pause event precedes the render that resets each ray to its two-unit resting length.
    await page.waitForFunction(sel => Array.from(document.querySelectorAll(sel)).every(line =>
      Math.abs(line.y1.baseVal.value - line.y2.baseVal.value - 2) < 0.001), selector);
  }
  const first = await page.evaluate(shape, selector);
  if (moving) {
    await page.waitForFunction(({ selector, first }) =>
      Array.from(document.querySelectorAll(selector), el => el.getAttribute('y2') ?? el.style.height).join(',') !== first,
    { selector, first });
  } else {
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(shape, selector), first, selector + ' should be still');
  }
}

async function sections(admin) {
  await admin.locator('.tab-btn').filter({ hasText: /Макет/ }).click();
  const mode = admin.getByLabel('Режим страницы (Page Mode)');
  await mode.selectOption('sections');
  await save(admin, true);
  const page = await openFixture(phone);
  const dots = page.locator('.sec-dots button');
  const current = page.locator('.sec-dots [aria-current=location]');
  const snap = () => page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType);
  assert.match(await snap(), /^y/);
  await dots.nth(1).click();
  await current.and(dots.nth(1)).waitFor();
  assert.equal(await page.locator('.bio-sec:focus').getAttribute('aria-label'), 'Блоки и ссылки');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await snap(), 'none');
  await dots.nth(0).press('Enter');
  await current.and(dots.nth(0)).waitFor();
  assert.equal(await page.locator('.bio-sec:focus').getAttribute('aria-label'), 'Профиль');
  assert.equal(await page.locator('audio').count(), 1);
  await page.close();
  await mode.selectOption('card');
  console.log('Section navigation via pointer and keyboard; motion-sensitive snapping');
}

async function responsiveMedia(admin) {
  await admin.locator('.tab-btn').filter({ hasText: /Контент/ }).click();
  await admin.getByLabel('Вид ссылок на телефоне').selectOption('cards');
  await admin.locator('.bio-links.style-icons').waitFor();
  await admin.getByRole('button', { name: /Phone/ }).click();
  await admin.locator('.bio-links.style-cards .link-title').first().waitFor();
  await expectVideo(admin, mobileClip);
  await admin.getByRole('button', { name: /Desktop/ }).click();
  await admin.locator('.bio-links.style-icons').waitFor();
  await expectVideo(admin, hdClip);

  const mode = admin.getByLabel('Визуализатор');
  await mode.selectOption('bars');
  if (await admin.locator('audio').evaluate(audio => audio.paused)) await admin.locator('.play-main').click();
  await expectSpectrum(admin, '.viz-bars span');
  await mode.selectOption('ring');
  await expectSpectrum(admin, '.av-spectrum line');
  const published = await save(admin, true);
  assert.equal(published.links.mobileLinkStyle, 'cards');
  assert.equal(published.audio.visualizer, 'ring');

  const live = await openFixture(phone);
  await live.locator('.bio-links.style-cards .link-title').first().waitFor();
  await expectSpectrum(live, '.av-spectrum line');
  await live.locator('.play-main').click();
  await live.waitForFunction(() => document.querySelector('audio').paused);
  await expectSpectrum(live, '.av-spectrum line', false);
  await live.locator('.play-main').click();
  await expectSpectrum(live, '.av-spectrum line');
  await live.emulateMedia({ reducedMotion: 'reduce' });
  await live.locator('.bio-fx-canvas').waitFor({ state: 'detached' });
  await expectSpectrum(live, '.av-spectrum line', false);
  await live.close();

  const fallback = await openFixture(phone, 'no-preference', true);
  await expectVideo(fallback, hdClip);
  await fallback.close();
  console.log('Mobile and desktop sources, broken-video fallback, link styles, live bars and ring');
}

async function terminal(admin) {
  await admin.locator('.tab-btn').filter({ hasText: /Контент/ }).click();
  const gate = admin.getByLabel('18+', { exact: true }).first();
  await gate.check();
  await admin.locator('.tab-btn').filter({ hasText: /Макет/ }).click();
  const mode = admin.getByLabel('Режим страницы (Page Mode)');
  await mode.selectOption('terminal');
  await admin.getByLabel('Имя в строке терминала').fill('orbit');
  await admin.getByLabel('Цвет терминала').selectOption('amber');
  await admin.locator('.term-shell.theme-amber').waitFor();
  await save(admin, true);

  const page = await pageAt(phone, 'no-preference', true);
  await page.goto(origin);
  await page.locator('.splash-trigger').click();
  const input = page.getByLabel('Команда терминала');
  const log = page.locator('.term-log');
  await input.fill('about');
  await input.press('Enter');
  await log.getByText(fixtureName, { exact: true }).first().waitFor();
  await input.fill('help');
  await input.press('Enter');
  await log.getByText(/socials/).first().waitFor();
  await input.fill('Ссылки');
  await input.press('ArrowUp');
  assert.equal(await input.inputValue(), 'help');
  await input.press('ArrowUp');
  assert.equal(await input.inputValue(), 'about');
  await input.press('ArrowDown');
  assert.equal(await input.inputValue(), 'help');
  await input.press('ArrowDown');
  assert.equal(await input.inputValue(), 'Ссылки');
  await input.press('Enter');
  await log.getByText('YouTube · 18+').waitFor();
  assert.doesNotMatch(await log.innerText(), /youtube\.com|UID #|@media_fixture/);
  const link = page.locator('.term-links a[title=YouTube]');
  await link.tap();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Отмена').waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(page.url(), origin + '/');
  await page.setViewportSize({ width: 320, height: 700 });
  await page.locator('button[data-command=stats]').tap();
  await log.getByText(/Просмотры:/).first().waitFor();
  await input.fill('x'.repeat(65));
  await page.locator('.term-input-row button[type=submit]').tap();
  await log.getByText(/Команда не найдена/).first().waitFor();
  await assertFits(page, 'terminal at 320px');
  const clipped = await page.locator('.term-shell, .term-body, .term-input-row, .term-log').evaluateAll(nodes =>
    nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className));
  assert.deepEqual(clipped, [], 'terminal content clipped at 320px');
  await page.locator('button[data-command=clear]').tap();
  assert.equal(await log.locator('.term-line').count(), 0);
  assert.equal(await page.locator('audio').count(), 1);
  await page.close();
  await mode.selectOption('card');
  await admin.locator('.tab-btn').filter({ hasText: /Контент/ }).click();
  await gate.uncheck();
  console.log('Mobile terminal: history, keyboard and touch commands, 18+ warning, no clipping at 320px');
}

async function motion(admin) {
  await admin.locator('.tab-btn').filter({ hasText: /Эффекты/ }).click();
  await admin.getByLabel('Шлейф курсора').selectOption('dots');
  await admin.locator('.tab-btn').filter({ hasText: /Темы/ }).click();
  await admin.getByLabel('Эффект описания').selectOption('typewriter');
  const published = await save(admin, true);
  const page = await openFixture(phone);
  const pause = page.getByRole('button', { name: 'Пауза эффектов', exact: true });
  const video = page.locator('.video-toggle');
  const moving = async () => {
    await canvasReady(page);
    await page.locator('.bio-cursor-canvas').waitFor({ state: 'attached' });
    await page.locator('.bio-copy .bio-caret').waitFor();
    await expectSpectrum(page, '.av-spectrum line');
    assert.equal(await pause.getAttribute('aria-pressed'), 'false');
  };
  const still = async () => {
    await page.locator('.bio-fx-canvas').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.bio-cursor-canvas,.bio-caret').count(), 0);
    assert.equal(await page.locator('video').evaluate(el => el.paused), true);
    await expectSpectrum(page, '.av-spectrum line', false);
    assert.equal(await page.title(), published.meta.tabTitle);
    assert.equal((await page.locator('.bio-copy').innerText()).trim(), published.identity.bio);
    const running = await page.evaluate(() => document.getAnimations()
      .filter(a => a.playState === 'running' && a.effect.getTiming().iterations === Infinity)
      .map(a => a.animationName));
    assert.deepEqual(running, [], 'decorative CSS still running');
  };
  await moving();
  await page.waitForFunction(() => !document.querySelector('video').paused);
  await pause.press('Enter');
  assert.equal(await pause.getAttribute('aria-pressed'), 'true');
  assert.equal(await video.isDisabled(), true);
  const time = await page.locator('audio').evaluate(el => el.currentTime);
  await still();
  await page.waitForFunction(t => {
    const audio = document.querySelector('audio');
    return !audio.paused && audio.currentTime > t;
  }, time);
  await pause.click();
  await moving();
  await page.waitForFunction(() => !document.querySelector('video').paused);
  await video.click();
  await pause.click();
  await pause.press('Space');
  await moving();
  assert.equal(await page.locator('video').evaluate(el => el.paused), true, 'manual video pause lost');

  await pause.click();
  await page.reload();
  await page.locator('.splash-trigger').click();
  await page.locator('.bio-copy').waitFor();
  assert.equal(await pause.getAttribute('aria-pressed'), 'true', 'visitor pause lost after reload');
  await still();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await pause.click();
  await still();
  await page.close();
  console.log('Motion: pause and restore effects, preserve music and video preferences, reload, OS override');
}

async function cardDesign(admin) {
  await admin.locator('.tab-btn').filter({ hasText: /Макет/ }).click();
  const textures = new Set();
  for (const id of ['grid', 'dots', 'glow', 'mesh']) {
    await admin.getByLabel('Заливка поверхности').selectOption(id);
    const image = await admin.locator('.bio-card').evaluate(el => getComputedStyle(el).backgroundImage);
    assert.match(image, /gradient/, id + ' is not rendered');
    textures.add(image);
  }
  assert.equal(textures.size, 4, 'card textures must be distinct');
  const frame = admin.getByLabel('Анимация рамки');
  // Sample the frame itself. Spinning a filter on the whole card also recolors the content.
  const frameMoves = async (page, property) => {
    const initial = await page.locator('.bio-card').evaluate((card, prop) =>
      getComputedStyle(card, '::before').getPropertyValue(prop), property);
    assert.ok(initial, 'frame lacks ' + property);
    await page.waitForFunction(({ property, initial }) => {
      const card = document.querySelector('.bio-card');
      return getComputedStyle(card, '::before').getPropertyValue(property) !== initial;
    }, { property, initial });
    assert.equal(await page.locator('.bio-card').evaluate(el => getComputedStyle(el).filter), 'none');
  };
  for (const id of ['two-corners', 'single-line', 'rainbow']) {
    await frame.selectOption(id);
    await frameMoves(admin, id === 'two-corners' ? '--bio-corner-size' : '--bio-frame-angle');
  }
  await admin.locator('.tab-btn').filter({ hasText: /Темы/ }).click();
  const name = admin.getByLabel('Эффект имени');
  const bio = admin.getByLabel('Эффект описания');
  await name.selectOption('chrome');
  await bio.selectOption('fade-lines');
  const fade = await admin.locator('.bio-copy.fx-fade-lines').evaluate(el => getComputedStyle(el).animationName);
  assert.notEqual(fade, 'none');
  await bio.selectOption('marker');
  const published = await save(admin, true);
  assert.equal(published.layout.cardSurfacePattern, 'mesh');
  assert.equal(published.layout.borderAnimated, 'rainbow');
  const page = await openFixture(phone);
  await frameMoves(page, '--bio-frame-angle');
  for (const selector of ['.bio-card', '.bio-name.fx-chrome', '.bio-copy.fx-marker']) {
    const image = await page.locator(selector).evaluate(el => getComputedStyle(el).backgroundImage);
    assert.match(image, /gradient/, selector + ' missing visual treatment');
  }
  const staticFrame = () => page.locator('.bio-card').evaluate(el => getComputedStyle(el, '::before').animationName);
  await page.locator('.motion-toggle').click();
  assert.equal(await staticFrame(), 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.motion-toggle').click();
  assert.equal(await staticFrame(), 'none');
  await page.close();
  console.log('Animated borders, mesh surface, chrome and marker text, static frame on both pause modes');
}

function ownerContent(profile) {
  const { identity, meta, analytics, blocks, avatar, badges, links, audio, effects } = profile;
  const { type, mediaUrl, mobileVideoUrl, posterUrl, videoMuted } = effects.background;
  return {
    identity, meta, analytics, blocks,
    avatar: [avatar.url, avatar.bannerUrl], badges: badges.items, links: links.items,
    audio: [audio.tracks, audio.enabled, audio.autoplayOnEnter, audio.syncVideoWithAudio],
    media: [type, mediaUrl, mobileVideoUrl, posterUrl, videoMuted],
    welcome: [effects.splash.text, effects.splash.subtitle]
  };
}

async function themes(admin) {
  // Ensure a switch cannot silently reset a customized profile to the example data.
  await admin.locator('.tab-btn').filter({ hasText: /Профиль/ }).click();
  await admin.getByLabel('Имя (Display name)').fill('Orbit');
  await admin.getByLabel('@username', { exact: true }).fill('orbit_test');
  const compare = admin.getByRole('group', { name: 'Версия для предпросмотра' });
  await compare.getByRole('button', { name: 'Опубликованная' }).click();
  await admin.locator('.bio-name[aria-label="Media Test"]').waitFor();
  await compare.getByRole('button', { name: 'Черновик' }).click();
  await admin.locator('.bio-name[aria-label="Orbit"]').waitFor();
  assert.equal(await admin.getByLabel('Имя (Display name)').inputValue(), 'Orbit');
  console.log('Published comparison preserved unsaved edits');
  await admin.locator('.tab-btn').filter({ hasText: /Контент/ }).click();
  await admin.getByPlaceholder('https://...', { exact: true }).first().fill('https://example.org/orbit');
  await admin.getByPlaceholder('Название трека').first().fill('Orbit Sessions');
  await admin.locator('.tab-btn').filter({ hasText: /Темы/ }).click();
  const baseline = ownerContent(await save(admin, false));
  const palettes = new Set();
  const presets = ['silver-current', 'signal-desk', 'paper-studio', 'glacier-code', 'velvet-radio', 'tidal-atlas'];
  for (const id of presets) {
    await admin.locator('[data-preset="' + id + '"]').click();
    const profile = await save(admin, true);
    assert.equal(profile.theme.presetId, id);
    assert.deepEqual(ownerContent(profile), baseline, id + ' replaced owner data');
    palettes.add(profile.theme.accent);
    for (const viewport of [desktop, phone]) {
      const page = await pageAt(viewport);
      await page.goto(origin);
      if (profile.effects.splash.enabled) await page.locator('.splash-trigger').click();
      await page.locator('.bio-name[aria-label="Orbit"]').waitFor();
      if (id === 'signal-desk') await page.locator('.term-shell.theme-amber .bio-name.fx-marker').waitFor();
      if (id === 'silver-current') await page.locator('.bio-split-grid .bio-name.fx-chrome').waitFor();
      await page.locator('.bio-links a[href="https://example.org/orbit"]').waitFor();
      const accent = await page.locator('.bio-root').evaluate(el => getComputedStyle(el).getPropertyValue('--bio-accent').trim());
      assert.equal(accent, profile.theme.accent);
      await assertFits(page, id + ' public ' + viewport.width);
      const clipped = await page.locator('.bio-card, .bio-links, .audio-card, .term-shell').evaluateAll(nodes =>
        nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className));
      assert.deepEqual(clipped, [], id + ': clipped content at ' + viewport.width);
      await page.close();
    }
  }
  assert.equal(palettes.size, presets.length);
  console.log(presets.length + ' themes: desktop and phone layouts with customized identity, links, audio and media intact');
}

// Create new, synthetic test sources outside the repository and production build.
async function seedMediaFixture() {
  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  const render = (filter, args, relative) => execFileSync(ffmpeg, [
    '-v', 'error', '-nostdin', '-y', '-f', 'lavfi', '-i', filter, ...args,
    join(store.uploadsDir, relative.split('/').at(-1))
  ]);
  const video = ['-an', '-c:v', 'libx264', '-threads', '1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  render('testsrc2=s=640x360:r=24:d=4', video, hdClip);
  render('testsrc2=s=320x180:r=24:d=4', video, mobileClip);
  render('aevalsrc=0.25*sin(2*PI*220*t)*(0.55+0.35*sin(2*PI*0.7*t))+0.12*sin(2*PI*(630*t+90*t*t)):s=44100:d=12', [], testTone);

  const profile = await store.getDraft();
  Object.assign(profile.identity, { displayName: fixtureName, username: 'media_fixture', showUsername: false, showUid: false });
  Object.assign(profile.meta, { tabTitle: 'Media smoke test', animatedTabTitle: true });
  Object.assign(profile.layout, { cardWidth: 640, cornerWidgets: { views: 'inline', audio: 'detached' } });
  Object.assign(profile.effects.splash, { enabled: true, text: 'Open media test', countdownSec: 0 });
  Object.assign(profile.effects.background, {
    type: 'video', mediaUrl: hdClip, mobileVideoUrl: mobileClip, videoMuted: true,
    particleEffect: 'snow', particleIntensity: 0.9, particleSpeed: 1
  });
  Object.assign(profile.audio, {
    enabled: true, autoplayOnEnter: true, playerStyle: 'detached', visualizer: 'waveform',
    tracks: [{ id: 'synthetic-track', title: 'Test tone', artist: '', url: testTone, coverUrl: '', lrcText: '' }]
  });
  profile.links.linkStyle = 'icons';
  profile.links.items[0] = {
    ...profile.links.items[0], platform: 'youtube', label: 'YouTube',
    url: 'https://youtube.com', mode: 'link'
  };
  await store.saveDraft(profile);
}

let origin;
try {
  await seedMediaFixture();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const admin = await pageAt(desktop);
  await admin.goto(origin + '/admin');
  await admin.getByLabel(/Код установки/).fill(setupToken);
  await admin.getByLabel(/Пароль владельца/).fill(randomUUID());
  await admin.getByRole('button', { name: /Создать владельца/ }).click();
  await admin.locator('.tab-btn').filter({ hasText: /Темы/ }).click();
  await assertFits(admin, 'admin desktop');
  await save(admin, true);
  await exerciseMedia(desktop);
  await exerciseMedia(phone);
  const reduced = await openFixture(phone, 'reduce');
  assert.equal(await reduced.locator('.bio-fx-canvas,.bio-cursor-canvas,.oneko-cat').count(), 0);
  assert.equal(await reduced.locator('video').evaluate(video => video.paused), true);
  await reduced.locator('.video-toggle').click();
  await expectVideo(reduced, mobileClip);
  await reduced.close();
  console.log('Media fixture: reduced motion (no animated backgrounds)');
  await layoutParity(admin);
  await effects(admin);
  await admin.setViewportSize(phone);
  await assertFits(admin, 'admin phone');
  await admin.locator('.studio-preview audio, .studio-preview video').first().waitFor({ state: 'detached' });
  await admin.getByRole('button', { name: /^Просмотр$/ }).click();
  await admin.locator('.bio-root').waitFor({ state: 'visible' });
  await canvasReady(admin);
  await assertFits(admin, 'admin phone preview');
  await admin.getByRole('button', { name: 'Редактор', exact: true }).click();
  await admin.locator('.studio-preview audio, .studio-preview video').first().waitFor({ state: 'detached' });
  await admin.setViewportSize(desktop);
  await admin.reload();
  await sections(admin);
  await responsiveMedia(admin);
  await terminal(admin);
  await motion(admin);
  await cardDesign(admin);
  await themes(admin);
  assert.deepEqual(errors, []);
  console.log('Phone editor and preview: no outer horizontal scrolling or browser errors');
} finally {
  if (errors.length) console.error(errors);
  await browser?.close();
  server.close();
  await rm(dataDir, { recursive: true, force: true });
}
