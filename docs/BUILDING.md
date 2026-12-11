# BUILDING.md — Radiovia

> *"In the beginning, there was radio."*

This guide explains how to set up, develop, test, lint, and build **Radiovia**.

---

## Prerequisites

- **[Bun](https://bun.sh/) >= 1.4.5** (package manager, workspace runner, and `bun:test` test runner).
- **Git** (for version control).

Install dependencies from the repository root:

```bash
bun install
```

---

## Workspace Layout

- `packages/core` (`@radiovia/core`): Pure TypeScript domain models, stream utilities, deduplication, dial math, port interfaces, and radio providers. Zero Svelte, DOM, IndexedDB, or Bun runtime lock-in.
- `apps/web` (`@radiovia/web`): Svelte 5 + SvelteKit 3 static SPA (`@sveltejs/adapter-static`, SSR disabled, subpath-safe PWA).

---

## Common Commands (Repository Root)

| Command | Purpose |
| :--- | :--- |
| `bun run dev` | Start the local SvelteKit dev server (root base path) |
| `bun run build` | Build the static SPA into `apps/web/build/` |
| `bun run preview` | Preview the built static site locally |
| `bun run test` | Run all `bun:test` unit suites across `packages/` and `apps/` |
| `bun run typecheck` | Run TypeScript checks in `@radiovia/core` and `svelte-check` in `@radiovia/web` |
| `bun run lint` | Run ESLint and Prettier checks across the workspace |
| `bun run format` | Format workspace files with Prettier |
| `bun run verify` | Run `typecheck`, `lint`, `test`, and `build` sequentially |

---

## Subpath Builds (GitHub Pages / Environment Isolation)

`apps/web/vite.config.ts` reads `BASE_PATH` at build time (`''` during `vite dev`). Set `BASE_PATH` when deploying under a repository subpath:

```bash
# Linux / macOS
BASE_PATH=/radiovia bun run build
```

```powershell
# Windows PowerShell
$env:BASE_PATH = "/radiovia"
bun run build
Remove-Item Env:BASE_PATH
```

### Static Path & PWA Rules (ADR-06)

- Never hardcode root-relative URLs (`/icons/...`); always use SvelteKit's `asset()` / `resolve()` helpers or `%sveltekit.assets%`.
- IndexedDB storage automatically namespaces its database name by active base path (`radiovia` vs `radiovia-dev`).
- Service Worker caches are scoped by `self.registration.scope` so subpath deployments on the same origin do not collide.

---

## CI/CD Pipelines

- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml): Runs `typecheck`, `lint`, `test`, and subpath `build` on non-`master` pushes (ignoring doc-only edits) and on pull requests targeting `master`.
- [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml): On every push to `master` (or manual dispatch), installs dependencies, runs `typecheck`, `lint`, `test`, builds `apps/web/build` with `BASE_PATH=/<repo>`, verifies PWA outputs, and deploys to GitHub Pages (ADR-06).
