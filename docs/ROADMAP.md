# ROADMAP.md — Radiovia

> *"In the beginning, there was radio."*

This roadmap tracks the planned evolution of **Radiovia** from a tactile, local-first web radio MVP to a cross-platform ecosystem (PWA, mobile, desktop, CLI, and optional self-hosted backend).

Priority rule: **never break zero-friction local usage.** Every phase builds on the previous one without forcing accounts, servers, or heavy dependencies.

---

## Phase 0 — Foundation & Monorepo Setup
Lay down a clean, testable architecture before building UI features.

- [x] Initialize Bun workspaces monorepo (`packages/core`, `apps/web`, `docs/`).
- [x] Configure strict TypeScript, linting, formatting, and `bun test packages apps`.
- [x] Define core domain models (`Station`, `Band`, `Favorite`, `PlaybackState`) in `@radiovia/core`.
- [x] Define platform port interfaces (`StorageAdapter`, `AudioPlayer`, `HapticsAdapter`, `RadioProvider`).
- [x] Implement initial Radio Browser provider in `@radiovia/core` with deduplication, stream validation helpers, and `bun:test` TDD coverage.
- [x] Configure Svelte 5 + SvelteKit as a 100% static SPA (`adapter-static`, no SSR, dynamic base path support).
- [x] Set up CI/CD pipelines for `master` and `dev` deployments (GitHub Pages / Cloudflare Pages) with isolated storage/SW safety
	- Take inspiration from .references/
- [x] Document setup and build commands in `docs/BUILDING.md`.

---

## Phase 1 — MVP: *Listen via radio* (PWA)
Deliver the core domestic-object experience: open, turn the dial, listen immediately.

- [ ] **Tactile UI & Pure CSS Craft**
  - [ ] Responsive rotary knob (*manopola*) component in Svelte 5 + pure CSS (smooth touch, pointer, and wheel interaction).
  - [ ] Separate physical-feeling band selector so tuning and mode switching never conflict.
  - [ ] Minimal, warm, asset-free CSS styling (layered shadows, crisp typography, low RAM footprint).
- [ ] **Haptics & Tactile Audio Feedback**
  - [ ] Subtle synthesized Web Audio mechanical click on dial detents (with mute toggle).
  - [ ] `navigator.vibrate()` fallback on supported mobile browsers.
- [ ] **Listen via radio Band**
  - [ ] Instant station search, quick tuning, and stream playback via HTML5 `<audio>`.
  - [ ] Media Session API integration (lock-screen controls, metadata, artwork).
  - [ ] Local favorites and recent stations persisted in IndexedDB.
  - [ ] Graceful handling of dead/broken streams and HTTPS mixed-content fallbacks.
- [ ] **PWA Polish**
  - [ ] Web App Manifest, icons, and installable offline app shell.
  - [ ] Subpath-safe Service Worker registration.

---

## Phase 2 — Atmosphere & Discovery: *Travel* & *Relax via radio*
Expand the radio bands while keeping the device calm and lightweight.

- [ ] **Travel via radio**
  - [ ] Low-friction global discovery by country/region and "surprise/wander" tuning.
  - [ ] Support for additional pluggable radio providers (e.g., curated community indexes alongside Radio Browser) to reduce dead streams.
- [ ] **Relax via radio**
  - [ ] Native ambient soundscapes band (rain, embers, waves, brown/pink noise, lo-fi room tone) integrated seamlessly with the dial.
  - [ ] Optional sleep timer.
- [ ] **Living Backgrounds**
  - [ ] Lightweight ambient visual themes (warm gradients, embers, stars, bubbles).
  - [ ] Strict GPU/battery guards: pause animations when hidden/backgrounded and avoid heavy `backdrop-filter` over moving layers.

---

## Phase 3 — Native Hardware Feel (Mobile & Desktop)
Package the exact same static frontend for pocket and desktop use without branching the codebase.

- [ ] **Mobile App (Capacitor — iOS & Android)**
  - [ ] Native haptics adapter using `@capacitor/haptics` (`selectionChanged` / Taptic Engine on iOS).
  - [ ] Reliable background/foreground audio service (surviving screen lock and network handoffs).
  - [ ] Native handling for legacy `http://` radio streams.
- [ ] **Desktop App (Tauri — optional lightweight wrapper)**
  - [ ] Minimal system-WebView build for Linux, macOS, and Windows.
  - [ ] System tray icon and global hardware media key bindings.

---

## Phase 4 — Optional Self-Hosted Backend & CLI
Unlock multi-device persistence, stream proxying, and power-user workflows while keeping the frontend 100% usable standalone.

- [ ] **Self-Hosted Server (`apps/server` — Bun + `bun:sqlite`)**
  - [ ] Serve the static `apps/web` bundle alongside `/api/*` from a single lightweight process (~35–60 MB RAM) and Docker image.
  - [ ] Automatic backend detection via `/api/health` (plus manual server URL setting in PWA/mobile apps).
  - [ ] Cross-device favorites and settings sync.
  - [ ] Zero-buffering streaming proxy (`Response` piping) for legacy `http://` and CORS-blocked stations.
  - [ ] ICY metadata extraction (*"Now Playing"* track titles).
  - [ ] Lightweight single-user/family protection (PIN/token), with room for multi-user auth later.
- [ ] **Terminal Client (`apps/cli` — Bun)**
  - [ ] Lightweight CLI/TUI reusing `@radiovia/core`.
  - [ ] Local favorites via `bun:sqlite` and audio playback delegated to `mpv` / `ffplay` via `Bun.spawn()`.
  - [ ] Standalone single-file binaries via `bun build --compile`.

---

## Phase 5 — Future Bands (Connected & Social)
Optional bands unlocked when connected to a Radiovia backend (self-hosted or hosted).

- [ ] **Friends via radio**
  - [ ] Lightweight presence ("what friends are tuned into") and shared tuning rooms over Bun WebSockets.
- [ ] **Server via radio**
  - [ ] Turn personal self-hosted libraries (Navidrome / Subsonic / Jellyfin) into a dedicated radio band inside Radiovia.