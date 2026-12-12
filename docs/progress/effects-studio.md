# Effects Studio

Author: Codex. Base: task/bio-builder-v1 (add942a), PR #5.

Scope: improve the effects editing workflow and profile effects without changing deployment, account settings, or existing presets.

## Changes

- Added six particle scenes: aurora, meteors, bokeh, ribbons, water ripples and prisms. The optional `particleSpeed` field defaults to 1 without a schema version bump. Older presets retain their effect IDs.
- The effects panel shows the full catalogue, one-click combinations, live intensity and speed controls, and a separate entrance preview. Ordinary editor changes can be undone and redone.
- Profile preview breakpoints now use the profile container. Particle and pointer surfaces adapt to their element size, use elapsed time, and avoid idle work while hidden or, for pointer trails, when there is nothing to animate.
- The entrance effect now has a visible exit transition and hands keyboard focus to the profile. The system's reduced-motion preference also stops background and pointer movement and animated text. The video control stays independent of audio.

## Verification

- Built and opened all six new scenes in Chromium. Verified the canvas drew non-empty frames and inspected a visual contact sheet.
- Used a disposable local owner and a temporary media fixture to verify the entrance, independent video/audio controls, viewport overflow and live reduced-motion handling at 1440 × 900, 390 × 844 and 320 × 760.
- No changes to the deployment, published data on a live instance, access gating, original preset media or release packaging. Browser viewport emulation is not a physical phone test.
- `npm test`: svelte-check 0 errors / 0 warnings, 11 Vitest tests, 1 server workflow test. `npm run build` succeeds.
- `node web/scripts/effects-smoke.mjs`: end-to-end /admin and / browser smoke passes with Playwright and Chromium (set `CHROMIUM_PATH` if needed). Covers all 17 effects plus Off, splash replay, ordinary Undo/Redo, preview canvas resizing, Bento and Cinematic Split phone parity, and keeping a saved draft separate from publication.

- Mobile editor mounts preview only while visible, so hidden preview cannot play video or audio.

## Second pass: themes, audio and mobile

- Four original, deterministic appearance presets: Paper Studio (portfolio), Glacier Code (projects), Velvet Radio (music), Tidal Atlas (sections). Appearance presets preserve identity, links, blocks, tracks and background media.
- Profile preview compares the current draft with the published snapshot without writing either. The existing per-element reveal setting now has three implemented entrance variants. Section navigation follows scrolling, supports keyboard focus and can snap without forcing motion.
- Background video and links can change at a rendered profile width of 600 px. Video uses the poster before entry and when no source loads, with a fallback to the other configured source if needed.
- Audio bars, waveform, avatar ring and beat pulse are driven by analysis of local playback when supported. Analysis uses a separate capture stream rather than rerouting the audible output. Remote or unsupported audio can still play, with a static visual fallback. Reduced motion stops analysis and movement, not the song.
- Verified 20 web tests and the server workflow test, with no Svelte errors/warnings and a successful production build. Chromium checks exercised the theme gallery down to 320 CSS px, phone/desktop source choice, broken mobile source fallback, section navigation, published/draft comparison and live audio visuals. The physical-device experience and installation on a real VPS were not tested.

## Third pass: finish existing effects and layouts

- Public **Пауза эффектов** stops CSS and text animation, floating particles, mouse trail and card tilt. It pauses the background video and audio visualizer without stopping music. Turning effects back on respects any manual video pause. Public preferences last for the browser tab; testing them inside the editor does not change the visitor preference.
- Top-right widgets now share one stack instead of covering each other when the motion control, counter and music player are all enabled.
- Implemented animated single-line / two-corner rims, and restricted rainbow motion to the frame instead of recoloring profile content. Grid, dots, glow and mesh now render as independent card surfaces. Chrome, marker and the existing descending text reveal work with reduced-motion fallbacks.
- Horizon is a two-panel ID layout on wide cards and stacks on phones. Stacked separates the identity from links/blocks with an inset surface. New gallery looks: Silver Current (cinematic chrome and mesh) and Signal Desk (amber terminal).
- The terminal layout renders the real profile header, avatar, badges, profile text, content blocks and interactive links. Commands are fixed profile views, not a shell. Buttons work on touch; ↑/↓ recall recent commands. Typing speed controls the reveal and respects both system and visitor motion settings.
- Production build and 27 web tests plus the server workflow test passed without Svelte warnings. Chromium checks exercised frame animation and static fallback, both new looks, keyboard and touch terminal controls, the 320 px layout, and music continuing during visitor pause.
