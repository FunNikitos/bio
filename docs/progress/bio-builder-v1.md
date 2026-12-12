# Конструктор bio v1 и перенос настроек из 4 платформ

Gemini · 25 ноября 2026 · ветка `task/bio-builder-v1`.

- **Цель:** перенести настройки и эффекты, собранные при обходе живых кабинетов `vaults.lol`, `guns.lol`, `btw.bio` и `mychar.gg`, в наш проект — в виде единой схемы `profile.v1`, фронтенда на **Svelte + TypeScript** (публичная страница `/` и редактор `/admin`) и локального dev-сервера на **Node.js** (временный адаптер вместо Rust + Axum, т. к. на текущем ПК не установлены `rustc`/`cargo` и `docker`).
- **Область правок:** `.gitignore`, `docs/progress/bio-builder-v1.md`, `docs/research/live-settings-matrix.md`, `schema/profile.v1.schema.json`, `web/` (Svelte + TypeScript) и `server/` (локальный сервер черновиков, публикаций, загрузок и опционального счётчика просмотров/кликов).
- **Статус:** стартовая заметка; далее разворачиваются схема `profile.v1`, матрица настроек, редактор `/admin` и рендерер `/`.
