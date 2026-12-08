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

## ADR-06: Initial Deployment — GitHub Pages Aligned to `dev`
- **Decision:** Keep early deployment simple by publishing GitHub Pages directly from the `dev` branch under the repository subpath (`/radiovia/`), reading `paths.base` dynamically from environment configuration.
- **Why:** Minimizes CI/CD friction during MVP development while keeping deployments live and testable at every iteration.
- **PWA Safety Rules (required from day one):**
  - Never hardcode root-relative asset paths (`/icon.png`); always resolve via SvelteKit's configured base path.
  - Namespace IndexedDB database names by environment/base path (e.g., `radiovia` vs `radiovia-dev`) so future multi-environment deploys on the same GitHub Pages origin (`*.github.io`) never corrupt each other's local storage.
  - Scope Service Worker registration cleanly to the active base path.

## ADR-07: Styling — Pure CSS Craft with Optional Layout-Only Tailwind
- **Decision:** Use scoped Svelte CSS and CSS Custom Properties for all visual and tactile styling. If Tailwind is included, restrict its use strictly to layout/spacing utilities—never Tailwind's visual look or component styling.
- **Why:** Keeps client bundles tiny, preserves the bespoke domestic-object aesthetic, and prevents visual bloat.