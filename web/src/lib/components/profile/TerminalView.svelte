<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { terminalCommands, terminalPrompt, terminalResponse, terminalTypingDelay } from '../../engine/profileTerminal';
  import type { ProfileConfigV1 } from '../../schema/profile';
  import BlocksSection from './BlocksSection.svelte';
  import LinksSection from './LinksSection.svelte';

  interface Props {
    profile: ProfileConfigV1;
    views: number;
    likes: number;
    identityBlock: Snippet;
    compact?: boolean;
    motionPaused?: boolean;
    onTrackClick?: (linkId: string) => void;
    onNotify?: (msg: string) => void;
  }

  let { profile, views, likes, identityBlock, compact = false, motionPaused = false, onTrackClick, onNotify }: Props = $props();

  const prompt = $derived(terminalPrompt(profile));
  const typingDelay = $derived(terminalTypingDelay(profile.layout.terminalMode.typingSpeed));
  const visibleCount = $derived(profile.links.items.filter(link => link.visible).length);
  const historyLimit = 20;
  let cmdInput = $state('');
  let history = $state<{ id: number; cmd: string; lines: string[] }[]>([]);
  let nextId = 0;
  let cursor = 0;
  let unfinished = '';
  let log = $state<HTMLDivElement | null>(null);
  let form = $state<HTMLFormElement | null>(null);

  async function runCommand(value: string) {
    const cmd = value.trim();
    if (!cmd) return;
    const lines = terminalResponse(cmd, profile, views, likes);
    history = lines ? [...history, { id: nextId++, cmd, lines }].slice(-historyLimit) : [];
    cmdInput = unfinished = '';
    cursor = history.length;
    await tick();
    // Reveal the new response without moving focus or opening the keyboard on touch.
    if (log?.lastElementChild instanceof HTMLElement) log.scrollTop = log.lastElementChild.offsetTop;
    form?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function recall(event: KeyboardEvent) {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (log && log.scrollHeight > log.clientHeight && (event.key === 'PageUp' || event.key === 'PageDown')) {
      event.preventDefault();
      log.scrollTop += (event.key === 'PageUp' ? -1 : 1) * log.clientHeight * .85;
      return;
    }
    if (!history.length || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    if (event.key === 'ArrowDown' && cursor === history.length) return;
    event.preventDefault();
    if (cursor === history.length) unfinished = cmdInput;
    cursor = Math.max(0, Math.min(history.length, cursor + (event.key === 'ArrowUp' ? -1 : 1)));
    cmdInput = history[cursor]?.cmd ?? unfinished;
  }
</script>

<section
  class="term-shell theme-{profile.layout.terminalMode.theme}"
  class:typing={!motionPaused && typingDelay > 0}
  style:--key-delay="{typingDelay}ms"
  aria-label="Терминал профиля"
>
  <div class="term-bar" aria-hidden="true">
    <i></i><i></i><i></i>
    <span class="term-title">{prompt}</span>
    <span>~/bio</span>
  </div>
  <div class="term-body">
    <div class="term-line" aria-hidden="true">
      <span class="ps1">$</span>
      {#key typingDelay}<span class="typed" style:--chars="6">whoami</span>{/key}
    </div>
    <div class="term-profile">{@render identityBlock()}</div>

    {#if profile.layout.blocksBeforeLinks}<BlocksSection blocks={profile.blocks} />{/if}

    {#if visibleCount}
      <nav class="term-links" aria-label="Ссылки профиля">
        <div class="term-line" aria-hidden="true"><span class="ps1">$</span> socials <span class="count">[{visibleCount}]</span></div>
        <LinksSection {profile} {compact} {onTrackClick} {onNotify} />
      </nav>
    {/if}

    <div class="console">
      <div
        class="term-log" role="log" aria-label="История команд" aria-live="polite"
        bind:this={log}
      >
        {#each history as entry (entry.id)}
          <div class="entry">
            <div class="term-line">
              <span class="ps1" aria-hidden="true">$</span>
              <span class:typed={entry.cmd.length <= 10} style:--chars={entry.cmd.length}>{entry.cmd}</span>
            </div>
            {#each entry.lines as line}
              <div class="term-out">{line}</div>
            {/each}
          </div>
        {/each}
      </div>

      <div class="term-commands" role="group" aria-label="Быстрые команды">
        {#each terminalCommands as command}
          <button type="button" data-command={command.name} title={command.label}
            onclick={() => runCommand(command.name)}>{command.name}</button>
        {/each}
      </div>
      <form class="term-input-row" bind:this={form} onsubmit={(e) => { e.preventDefault(); runCommand(cmdInput); }}>
        <span class="ps1" aria-hidden="true">$</span>
        <input
          type="text"
          bind:value={cmdInput}
          onkeydown={recall}
          maxlength="80"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck={false}
          enterkeyhint="send"
          placeholder="Введите help"
          aria-label="Команда терминала"
          aria-keyshortcuts="ArrowUp ArrowDown PageUp PageDown"
        />
        <button type="submit" disabled={!cmdInput.trim()} aria-label="Ввести команду">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 5v8H4m6-6-6 6 6 6" />
          </svg>
        </button>
      </form>
    </div>
    {#if !profile.layout.blocksBeforeLinks}<BlocksSection blocks={profile.blocks} />{/if}
  </div>
</section>

<style>
  .term-shell {
    --term-fg: color-mix(in srgb, var(--bio-accent) 45%, white);
    --term-line: color-mix(in srgb, var(--term-fg) 20%, transparent);
    --bio-text: #f0f4f6;
    --bio-text-muted: #b7c3ca;
    --bio-card-color: #11181e;
    width: 100%;
    border-radius: var(--bio-card-radius, 16px);
    background: linear-gradient(120deg, color-mix(in srgb, var(--term-fg) 5%, transparent), transparent 50%), rgba(7, 11, 16, .94);
    backdrop-filter: blur(var(--bio-card-blur, 14px));
    border: 1px solid var(--term-line);
    box-shadow: 0 20px 70px #0006;
    font: .9em/1.5 "JetBrains Mono", ui-monospace, Consolas, monospace;
    text-align: left;
    color: var(--bio-text);
    overflow-wrap: anywhere;
    container: terminal / inline-size;
  }
  .theme-green { --term-fg: #66f4a1; }
  .theme-amber { --term-fg: #ffcd67; }
  .theme-white { --term-fg: #f8fafc; }

  .term-bar {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 11px 16px;
    background: #ffffff08;
    border-radius: inherit;
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
    border-bottom: 1px solid var(--term-line);
    font-size: .79rem;
    color: var(--bio-text-muted);
  }
  .term-bar i { width: 9px; height: 9px; border-radius: 50%; background: #ee7974; }
  .term-bar i:nth-child(2) { background: #fbbf55; }
  .term-bar i:nth-child(3) { background: #55cb85; }
  .term-title { flex: 1; text-align: center; }

  .term-body, .term-profile, .console, .term-links { display: flex; flex-direction: column; gap: 12px; }
  .term-body {
    --bio-accent: var(--term-fg);
    --bio-name-font: inherit;
    --bio-icon-size: 30px;
    padding: clamp(14px, 4cqw, 24px);
  }
  .term-line { display: flex; align-items: baseline; gap: .6em; color: var(--term-fg); }
  .ps1 { font-weight: 800; color: var(--term-fg); }
  .count { color: var(--bio-text-muted); font-size: .82em; }
  .term-profile { gap: 9px; }
  .term-profile :global(.bio-banner) { margin: 0; border-radius: 8px; }
  .term-profile :global(.bio-header) {
    --bio-avatar-size: 64px;
    flex-direction: row;
    gap: 19px;
    padding: 4px;
    text-align: left;
  }
  .term-profile :global(.bio-banner + .bio-header) { flex-direction: column; }
  .term-profile :global(.id-title-row), .term-profile :global(.id-sub-meta),
  .term-profile :global(.badges-wrap), .term-profile :global(.ptags) { justify-content: flex-start; }
  .term-profile :global(.bio-name) { font-size: clamp(1.3rem, 6cqw, var(--bio-name-size)); }
  .term-profile :global(.bio-copy) { text-align: left; }
  .term-profile :global(.badges-wrap) { align-self: flex-start; transform-origin: left center; }
  .term-profile :global(.ptag) { border: 0; padding: 0 5px 0 0; color: var(--term-fg); background: transparent; }
  .term-profile :global(.ptag)::before { content: '#'; }
  .term-links :global(.bio-link-item) { gap: 7px; padding: 6px 9px; min-height: 44px; border-radius: 8px; max-width: 100%; }
  .term-links :global(.style-icons .bio-link-item) { padding: 7px; }
  .term-links :global(.link-title) { font-size: .86rem; }
  .term-links :global(.link-chip) { font-size: .68rem; padding: 3px 6px; border-radius: 5px; }
  .term-body :global(.blk-clock), .term-body :global(.dc-name) { flex-wrap: wrap; }
  .console { gap: 9px; }
  .term-log {
    position: relative;
    max-height: min(32dvh, 15rem);
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--term-line) transparent;
    font-size: .94em;
  }
  .term-log:not(:has(.entry)) { margin-bottom: -9px; }
  .term-log:focus-visible { outline: 2px solid var(--term-fg); outline-offset: 3px; }
  .entry { padding-block: 4px; }
  .term-out { padding-left: 1.2em; white-space: pre-wrap; }

  .term-commands { display: flex; flex-wrap: wrap; gap: 6px; }
  button {
    min-height: 38px;
    padding: 5px 10px;
    font-size: .84rem;
    color: var(--term-fg);
    background: color-mix(in srgb, var(--term-fg) 6%, transparent);
    border: 1px solid var(--term-line);
    border-radius: 7px;
    cursor: pointer;
  }
  button:enabled:hover, button:focus-visible { background: var(--term-fg); color: #080c12; }
  button:disabled { opacity: .58; cursor: default; }
  .term-input-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 3px 3px 3px 12px;
    background: #0006;
    border: 1px solid var(--term-line);
    border-radius: 9px;
    scroll-margin-bottom: 76px;
  }
  .term-input-row:focus-within { border-color: var(--term-fg); }
  .term-input-row input {
    flex: 1;
    min-width: 0;
    padding: 9px 0;
    font-size: 1rem;
    background: transparent;
    border: none;
    outline: none;
  }
  .term-input-row input::placeholder { color: var(--bio-text-muted); }
  .term-input-row button { display: grid; place-items: center; min-width: 44px; min-height: 44px; }

  @container terminal (max-width: 410px) {
    .term-commands button { flex: auto; min-height: 44px; }
    .term-profile :global(.bio-header) { gap: 13px; }
    .term-profile :global(.badges-wrap) { border-radius: 8px; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .typing .typed {
      animation: type-command calc(var(--key-delay) * var(--chars)) steps(var(--chars)) backwards;
    }
  }
  @keyframes type-command {
    from { clip-path: inset(0 100% 0 0); }
    to { clip-path: inset(0); }
  }
</style>
