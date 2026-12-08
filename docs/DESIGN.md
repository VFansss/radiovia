# DESIGN.md — Radiovia

> *"In the beginning, there was radio."*

## 1. Brand & Naming Identity
- **Name:** Always **Radiovia** (single word, never `radio-via`) across code, domains, packages, documentation, and copy.
- **Typographic play:** A subtle visual split (**radio**via or `radio·via`) is permitted *only* inside logos or hardware-style displays.
- **Official subtitle:** *"In the beginning, there was radio."*
- **Product metaphor:** Radiovia is a warm domestic object (kitchen counter, bedside, study)—not a station directory, spreadsheet, or streaming service clone. Features live inside it as **bands** following the **"X via radio"** pattern (*Listen*, *Travel*, *Relax*, *Friends*, *Server*).

## 2. The 10-Second Rule
Opening Radiovia should feel like switching on a physical radio:
1. Open the app (zero onboarding walls, zero mandatory login).
2. Turn the dial.
3. Feel/hear the mechanical click and get audio immediately.

## 3. Tactile Grammar & Controls
Keep controls physical, predictable, and mutually exclusive:
- **Rotary Knob (*Manopola*):** The centerpiece of the UI. Controls tuning / stepping through stations (or active band parameters). Must respond smoothly to touch drag, pointer drag, mouse wheel, and keyboard navigation.
- **Separate Band Selector:** A dedicated physical-feeling switch to change bands (*Listen*, *Travel*, *Relax*, etc.) so tuning and mode switching never conflict.
- **Tactile & Acoustic Feedback:** Progressive enhancement across platforms:
  1. Native haptics via `@capacitor/haptics` (`selectionChanged`) on mobile apps.
  2. `navigator.vibrate()` fallback on supported mobile browsers.
  3. Subtle, synthesized Web Audio mechanical click on detents everywhere (with a mute toggle).

## 4. Styling Philosophy (Skin-Oriented Pure CSS)
- **Pure CSS craft & external skins:** Since the interface intentionally has very few elements, build the tactile hardware feel (bevels, layered shadows, dial markings, indicator lights, crisp typography) with pure HTML and external skin stylesheets (`src/styles/skins/<skin>/`, modular per component) using `--rv-*` CSS Custom Properties, semantic `.rv-*` classes, and `data-*` state attributes—zero heavy image assets.
- **Component boundary:** Svelte components own structure, accessibility, interaction behavior, and only strictly *functional* CSS (e.g., `touch-action: none`, `user-select: none`, dynamic rotation transforms). Never put visual/aesthetic styling inside component `<style>` blocks so Radiovia can be cleanly reskinned without modifying components.
- **Tailwind boundary:** Tailwind utilities may optionally be used *strictly* for structural ergonomics (spacing, grid, flex, alignment), **never** for visual styling, default color palettes, or generic component aesthetics. Radiovia must never look like a standard SaaS dashboard or Tailwind template.

## 5. Living Backgrounds & Battery Respect
Subtle ambient visuals (warm gradients, embers, stars, bubbles) add atmosphere without competing with the controls:
- Cap animation complexity and frame rate (prefer lightweight CSS or ~30fps Canvas).
- Pause animations automatically on `visibilitychange` when the tab or app is hidden/backgrounded.
- Never layer heavy `backdrop-filter: blur()` effects over continuously moving backgrounds.

## 6. Non-Goals
To protect focus and prevent over-engineering, Radiovia explicitly avoids:
- Algorithmic feeds, recommendation carousels, or social noise in the core experience.
- Heavy UI component libraries or bloated icon frameworks.
- Cold, map-only or table-heavy directory interfaces.
- Mandatory accounts, tracking, or ads to play radio stations.