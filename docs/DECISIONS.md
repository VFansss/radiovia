# DECISIONS.md — Radiovia (Architecture Decision Log)

Lightweight record of settled architectural and technical decisions—plus known traps—so we don't revisit closed questions or hit avoidable bugs.

## ADR-01: 100% Static SPA (Svelte 5 + SvelteKit `adapter-static`, No SSR)
- **Decision:** Compile `apps/web` strictly as a static SPA with SSR disabled.
- **Why:** Guarantees a single frontend artifact that runs identically as a GitHub Pages PWA, inside Capacitor (iOS/Android), inside a future Tauri desktop shell, and served statically by `apps/server`.

## ADR-02: Pure TypeScript Core (`packages/core`) in Bun Workspaces
- **Decision:** Keep all radio domain logic (models, providers, search, deduplication, port interfaces) inside `packages/core` with zero imports from Svelte, DOM APIs, `IndexedDB`, or Bun-only APIs.
- **Why:** Enables fast TDD via `bun:test` and direct code reuse across `apps/web`, `apps/server`, and a future `apps/cli`.

## ADR-03: Swappable Radio Providers
- **Decision:** Wrap Radio Browser behind a clean `RadioProvider` interface instead of coupling the app directly to its API schema.
- **Why:** Public radio directories periodically suffer from dead or disappearing streams. A provider abstraction lets us combine or swap in curated community indexes later with zero UI rewrites.

## ADR-04: Optional Self-Hosted Backend in Bun + `bun:sqlite` (Over PocketBase)
- **Decision:** When `apps/server` is built, implement it in Bun + `bun:sqlite` serving the static `apps/web` bundle plus `/api/*`, detected gracefully via `/api/health` (or a user-configured server URL).
- **Why:** Keeps RAM usage very low (~35–60 MB), reuses `@radiovia/core` in TypeScript, and handles radio-specific streaming needs (zero-buffering HTTP stream piping, ICY *"Now Playing"* metadata parsing, WebSockets) without introducing Go or maintaining a second tech stack.

## ADR-05: Handling Legacy `http://` Streams (Mixed Content)
- **Decision:** Handle non-HTTPS radio streams gracefully according to runtime environment:
  - **Standalone HTTPS PWA:** Filter or clearly flag HTTP-only streams blocked by browser mixed-content policies.
  - **Connected Bun Server:** Route through a streaming proxy that pipes `Response` bytes directly—never buffer audio streams in server RAM.
  - **Native Wrappers (Capacitor / Tauri):** Allow direct playback via native networking/audio layers.

## ADR-06: Deployment — GitHub Pages from `master`
- **Decision:** Publish GitHub Pages directly when pushing to the `master` branch under the repository subpath (`/radiovia/`), building and verifying the static SPA directly in the Pages workflow while reading `paths.base` dynamically from `BASE_PATH`.
- **Why:** Keeps `dev` free for work-in-progress iteration validated by CI, ensures every push/merge to `master` produces a tested clean build and deploys deterministically without fragile cross-workflow triggers, and avoids diverging build steps.
- **PWA Safety Rules (required from day one):**
  - Never hardcode root-relative asset paths (`/icon.png`); always resolve via SvelteKit's configured base path.
  - Namespace IndexedDB database names by environment/base path (e.g., `radiovia` vs `radiovia-dev`) so future multi-environment deploys on the same GitHub Pages origin (`*.github.io`) never corrupt each other's local storage.
  - Scope Service Worker registration cleanly to the active base path.

## ADR-07: Styling — Skin-Oriented Pure CSS (External Skin Stylesheets)
- **Decision:** Keep `.svelte` components visual-style-free (markup, behavior, accessibility, and strictly functional CSS such as `touch-action: none`, `user-select: none`, or dynamic CSS variable bindings for rotation). Place all visual and tactile styling in external skin stylesheets (e.g., `src/styles/skins/default/` split by component and imported from an entry stylesheet) targeting stable semantic `.rv-*` classes, `data-*` state attributes, and `--rv-*` CSS Custom Properties. If Tailwind is ever included, restrict it strictly to structural layout/spacing utilities—never visual styling.
- **Why:** Avoids Svelte scoped-selector hash lock-in, allows both lightweight palette themes (overriding `--rv-*` tokens) and radical geometry/material reskins without touching component code, keeps client bundles tiny, and preserves the bespoke domestic-object aesthetic.

## ADR-08: English-First UI, Paraglide-Ready i18n
- **Decision:** Ship the MVP UI in English only, deferring `@inlang/paraglide-js` (multi-language support) until after the core experience stabilizes.
- **Why:** Keeps MVP setup minimal while avoiding future rewrite friction.
- **Forward-Compatibility Rules:**
  - `@radiovia/core` must never emit hardcoded UI copy; expose typed status/error codes (e.g., `MIXED_CONTENT_BLOCKED`, `STREAM_UNREACHABLE`) and let the UI format messages.
  - Keep user-facing strings in `apps/web` centralized in a lightweight typed dictionary (e.g., `src/lib/i18n/en.ts`) so migrating to Paraglide (`messages/en.json`, `messages/it.json`, …) later is a mechanical 1:1 swap.