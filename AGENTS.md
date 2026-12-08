# AGENTS.md — Radiovia

> *"In the beginning, there was radio."*

## 1. Vision & Product Identity
**Radiovia** is a lightweight, local-first radio player designed like a warm domestic object (cooking, relaxing, cleaning) rather than a station directory or streaming clone.

- **Object metaphor:** Radiovia is the physical device. Features live inside it as **bands** using the **"X via radio"** pattern:
  - **Listen via radio** *(MVP priority)* — Instant playback, search, favorites.
  - **Travel via radio** *(planned)* — Low-friction global station discovery.
  - **Relax via radio** *(planned)* — Ambient soundscapes integrated as a native band.
  - **Friends / Server via radio** *(future)* — Optional social and self-hosted library integrations.
- **Zero-friction rule:** Never require an account, login, or backend to open the app and play a station, at least in the base functions of the app

## 2. Monorepo Structure (Bun Workspaces)
Strict separation between pure domain logic and app shells is mandatory:

```text
radiovia/
├── .references/	 # Repo that can be used for references of any kind (design, technical)
├── docs/            # Project documentation (BUILDING.md, ROADMAP.md, design notes)
├── packages/
│   └── core/        # Pure TypeScript domain logic (zero UI/DOM/runtime lock-in)
└── apps/
    ├── web/         # Svelte 5 + SvelteKit static SPA (PWA, Capacitor, future Tauri)
    ├── server/      # (Optional) Bun + bun:sqlite serving static web + /api/*
    └── cli/         # (Future) Bun terminal client reusing @radiovia/core
```

### Hard Architecture Boundaries
- **`packages/core`:** Owns station models, radio providers (starting with Radio Browser behind a swappable interface), search, filtering, deduplication, and abstract port interfaces (`StorageAdapter`, `AudioPlayer`). Must **never** import Svelte, `window`, `document`, `IndexedDB`, or Bun-only APIs.
- **`apps/web`:** Svelte 5 + SvelteKit compiled as a **100% static SPA** (`adapter-static`, **no SSR**). Implements platform adapters under `src/lib/platform/`:
  - **Storage:** IndexedDB by default, with optional sync when a backend is detected via `/api/health` (or user-configured URL).
  - **Audio:** HTML5 `<audio>` + Media Session API on web; native foreground audio hook on Capacitor.
  - **Haptics:** `@capacitor/haptics` (`selectionChanged`) on native → `navigator.vibrate()` fallback on Android web → subtle mutable Web Audio click everywhere.
- **`apps/server` (when added):** Bun + `bun:sqlite` serving the static build from `apps/web` plus `/api/*` (sync, HTTP stream proxy, ICY metadata). Always pipe proxied audio streams directly—never buffer streams in memory.

## 3. UX & Performance Standards
- **Tactile-first UI:** Center the interface on a responsive rotary knob (*manopola*) and a separate band selector so tuning and mode switching never conflict.
- **Pure CSS craft:** Favor lightweight HTML/CSS tactile styling (layered shadows, crisp geometry, zero heavy image assets) over heavy UI kits.
- **Living backgrounds:** Ambient motion (gradients, embers, stars, bubbles) must stay light on GPU/battery—avoid large `backdrop-filter` blurs over moving layers and pause animations when hidden/backgrounded.
- **Low RAM footprint:** Keep client bundles minimal and avoid unnecessary dependencies.
- **Skin-oriented-approach:** Don't mix style inside web components! Use only presentation + behaviour in components, don't insert code inside it (so the application can be easy reskinned)

## 4. Development Rules (KISS)
- **Tooling:** Bun + strict TypeScript across all workspaces.
- **MVP discipline:** Prioritize `@radiovia/core`, **Listen via radio**, audio reliability, and the rotary knob feel. Do not implement auth, social features, `apps/server`, or `apps/cli` unless explicitly requested.
- **Static path safety:** Never hardcode root-relative asset paths (`/icon.png`); always respect SvelteKit's configured base path so subpath deployments (`/radiovia/`, `/radiovia/dev/`) and root domains both work seamlessly.
- **Verify changes:** Run workspace type-checking, linting, tests (`bun test packages apps`), and build (`bun run build`) after edits; keep diffs small and focused.
- **Incremental idiomatic commits:** Whenever meaningful, verified progress is completed (a coherent milestone, passing TDD slice, or clean doc/config update), create a focused Git commit using an idiomatic, concise message (Conventional Commits in imperative mood, e.g., `feat(core): ...`, `fix(web): ...`, `docs: ...`, `ci: ...`). Never commit broken or unverified work, and avoid mixing unrelated changes in one commit.
- **TDD (Test-Driven Development):** Write `*.test.ts` suites using `bun:test` before or alongside implementation—especially for `@radiovia/core` and platform adapters—to catch regressions early.
- **Cross-platform & multi-paradigm:** Keep the core and adapters ready to run as a standalone SPA PWA, a self-hosted Bun app, a pluggable-backend client, and a mobile/desktop wrapper without branching the codebase.
- **Clean code & DRY:** Don't repeat code; keep everything tidy, well-spaced, and human-readable. Avoid code slop, prioritize reusability and clarity, and use a sensible folder structure.
- **`docs/BUILDING.md`:** Document how to compile each workspace, run the local dev environment, and execute common dev tasks. Keep it updated whenever build steps, scripts, or env requirements change.
- **`docs/ROADMAP.md`:** Check this file for planned features and project priorities before proposing or implementing new scope; update status only when features are completed.
- **`docs/DESIGN.md`:** Follow this for brand identity, tactile control grammar, CSS styling boundaries, living background limits, and non-goals before building any UI.
- **`docs/DECISIONS.md`:** Consult settled architecture decisions and known traps (PWA subpath isolation, mixed-content streams, static SPA rules) before proposing architectural changes.

## 5. Reference Repositories (`.references/`)
The local `.references/` directory contains curated external and personal repositories (e.g. personal CI/CD pipelines, UI experiments, POCs).

- **Consult first:** Before designing CI/CD workflows, radio integrations, audio handling, or project conventions from scratch, inspect `.references/` for proven patterns.
	- Start by reading .references/NOTES.md for useful references
	- Every pattern there is fair game unless an industry-established pattern clearly works better.
- **Adapt, don't blindly copy:** Radiovia's rules in Sections 2–4 always take precedence. Translate useful patterns to our stack (Bun, strict TS, Svelte 5 static SPA, pure `packages/core`)—never import old frameworks, SSR patterns, or heavy dependencies from references, or directly reference other projects in Radiovia's code or design.
- **Strictly read-only:** Never modify, lint, format, import from, or commit anything inside `.references/`.