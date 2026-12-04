# DESIGN.md

> The Blender design language applied to a precision tool: charcoal UI, one blue
> interaction accent, an orange brand mark, Inter, and editorial type that never gets in
> the way of the pixels.

**Product:** PaletteExtractorAndImageQuantizer (short mark **PEIQ**)
**Reference:** [blender.org](https://www.blender.org/) — specifically the saved
`5.3 — Blender` release page and its `style.css` (`bthree` theme).
**Scope:** single-page browser tool: app shell, empty state, working panels, Help drawer.
**Constraints:** zero dependencies, no build step, no runtime external/CDN assets
(Inter is self-hosted), offline-first, GPL-3.0.
**Themes:** two complete themes, dark and light, with **no mixed tokens**. Default is
automatic (`prefers-color-scheme`); a 3-state header toggle cycles
**auto → light → dark** and persists as `peiq.theme`. Switching is instant.
**Interaction tier:** **L1 — precise static** for the app; the site’s editorial reveal is
used only in the empty state and Guide.
**Dependencies:** CSS + a small vanilla `IntersectionObserver`. No GSAP, Lenis, WebGL,
video backgrounds, or scroll-jacking.
**Source of truth:** visual values and component CSS live here; behavior lives in
[`docs/spec/`](docs/spec/). If they disagree on a visual value,
this file wins; if they disagree on behavior, the spec wins.

> **Exactness note.** The site is a light-theme-first WordPress theme with a dark override.
> PEIQ ships **both themes as first-class**: the default follows the OS, and the dark theme
> is the fallback when no preference is available. Both token sets are complete; neither
> is an “optional skin.” The site’s UI accent is **blue** (`hsl(204 100% 50%)`); **orange**
> (`#ed8f31`) is the brand/logo color. We preserve that split instead of turning everything
> orange.

---

## 1. Visual Theme & Atmosphere

**Style:** Blender UI / Editorial (dark + light).

**Keywords:** charcoal, blue accent, orange brand, Inter, precise, editorial, dense,
technical, calm, matte.

**Tone:** confident and utilitarian — **NOT** corporate SaaS, neon gaming, glassmorphism,
or playful illustration. It is a workshop interface with an editorial voice.

**Feel:** the Blender release page’s design language, compressed into a tool: the image is
the hero, the panels are matte charcoal (or paper) blocks, the blue accent marks the active
path, and the orange brand appears only where the product signs its name.

**Interaction tier:** **L1** for the working UI. State changes only: hover, focus, active,
drawer, progress. The site’s `in-viewport-fade fade-up` reveal is allowed **only** in the
empty state and Guide sections, because it is editorial, not functional.

**Reference notes**

- Exact source: saved `5.3 — Blender.html` + `style.css` from the `bthree` theme.
- Adopt: `#1c1e22` / `#25282d` / `#30353b` charcoal stack, blue `hsl(204 100% 50%)`
  interaction accent, orange `#ed8f31` brand, Inter variable font, 6/12 px radii,
  4/8/16/24/48/96 px spacing, light-300 section headings with 800 `<strong>` words,
  150 ms state transitions, and the 1 s / 0.5 s / 60 px editorial reveal.
- Do not copy: Blender’s logo, wordmark, artwork, screenshots, CSS, or theme files.
  Use the design language, not the assets.
- The tool is the hero: the empty state shows a live canvas/palette preview or a
  canvas-generated palette mosaic, not a 3D render or video.
- The working UI is denser than the marketing site: editorial type belongs to the empty
  state, Guide, and footer; controls stay compact and scannable.
- **Two complete themes.** Every surface, text, border, shadow, input, semantic, and
  checkerboard token is defined in both dark and light. Components never rely on a value
  from the other theme; theme switching is instant and leaves no half-light state.
- **Minimal header.** Brand on the left; only the language toggle, theme toggle, and Help on
  the right.
  No mode tabs, download buttons, nav links, or account controls in the header. Mode,
  palette and dither settings live in the right rail; export is its own left
  column on desktop (above the canvas on mobile); image actions live in the stage
  toolbar.

---

## 2. Color Palette & Roles

All colors are CSS variables. Components must never contain hard-coded hex values.
`--peiq-` is the required prefix. The values below are taken from the site’s dark theme
and light-theme variables.

### Dark theme (default fallback)

```css
:root {
  color-scheme: dark;

  /* Surfaces */
  --peiq-bg: #1c1e22;                 /* shell, header, canvas chrome */
  --peiq-bg-secondary: #25282d;       /* page body, inputs, secondary nav */
  --peiq-bg-tertiary: #202327;        /* wells, dropdowns, canvas checker */
  --peiq-surface: #30353b;            /* cards, boxes, panels */
  --peiq-surface-hover: #454c54;      /* button/row hover */

  /* Text */
  --peiq-text: #c7cbd1;               /* body */
  --peiq-text-strong: #f9fafa;        /* headings, key values */
  --peiq-text-secondary: #a3adb9;     /* secondary labels (AA-adjusted) */
  --peiq-text-tertiary: #89939f;      /* metadata, muted (AA-adjusted) */
  --peiq-link: var(--peiq-accent);
  --peiq-link-hover: var(--peiq-accent-hover);

  /* Borders */
  --peiq-border: rgba(199, 203, 209, 0.15);
  --peiq-border-strong: #40474f;

  /* Interaction accent — blue, as on blender.org */
  --peiq-accent: hsl(204, 100%, 50%);
  --peiq-accent-hover: hsl(204, 100%, 62%);
  --peiq-accent-pressed: hsl(204, 100%, 42%);
  --peiq-accent-bg: hsla(204, 100%, 50%, 0.10);
  --peiq-accent-bg-hover: hsla(204, 100%, 50%, 0.20);
  --peiq-accent-text: var(--peiq-accent);
  --peiq-accent-rgb: 0, 153, 255;
  --peiq-text-on-accent: #0b1220;     /* contrast fix; site uses #fff */

  /* Brand — orange, as the Blender mark */
  --peiq-brand: #ed8f31;
  --peiq-brand-rgb: 237, 143, 49;
  --peiq-brand-soft: rgba(237, 143, 49, 0.16);
  --peiq-brand-text: var(--peiq-brand);
  --peiq-brand-ink: #b35c00;          /* on light surfaces */

  /* Buttons (site dark theme) */
  --peiq-btn-color: #bec6d0;
  --peiq-btn-bg: #40474f;
  --peiq-btn-bg-hover: #454c54;
  --peiq-btn-accent-bg: linear-gradient(350deg, #6183ff, #47aaf5);
  --peiq-btn-accent-bg-hover: linear-gradient(350deg, #708fff, #5ab3f6);
  --peiq-btn-accent-shadow:
    0 2px 4px rgba(0, 82, 255, 0.18),
    0 8px 24px rgba(0, 82, 255, 0.12);

  /* Inputs (site dark theme) */
  --peiq-input-bg: #25282d;
  --peiq-input-bg-hover: #202327;
  --peiq-input-border: var(--peiq-input-bg);

  /* Code */
  --peiq-code: #d6b6d8;
  --peiq-code-bg: rgba(208, 38, 217, 0.08);

  /* Semantic (site dark theme) */
  --peiq-success: #5c9325;
  --peiq-success-bg: #404f30;
  --peiq-success-text: #99b77b;
  --peiq-warning: #e4a511;
  --peiq-warning-bg: rgba(234, 185, 72, 0.40);
  --peiq-warning-text: #f4dca4;
  --peiq-danger: #ee5353;
  --peiq-danger-bg: #4d2e2e;
  --peiq-danger-text: #e96363;
  --peiq-info: #51aefb;
  --peiq-info-bg: rgba(76, 153, 240, 0.20);
  --peiq-info-text: #4c99f0;
  --peiq-focus: var(--peiq-accent);

  /* Canvas checkerboard */
  --peiq-checker-a: #202327;
  --peiq-checker-b: #25282d;

  /* Color picker content: the field and the hue ramp show the color being picked, so
     these are identical in both themes and are declared once. */
  --peiq-picker-ink: #000000;
  --peiq-picker-paper: #ffffff;
  --peiq-picker-hue-ramp: linear-gradient(
    to right,
    hsl(0 100% 50%),
    hsl(60 100% 50%),
    hsl(120 100% 50%),
    hsl(180 100% 50%),
    hsl(240 100% 50%),
    hsl(300 100% 50%),
    hsl(360 100% 50%)
  );

  /* Shadows (site values) */
  --peiq-shadow-card: 0 2px 4px rgba(0, 0, 0, 0.05);
  --peiq-shadow-card-lg: rgba(5, 5, 6, 0.20) 0 8px 24px;
  --peiq-shadow-popover: 0 16px 40px rgba(5, 5, 6, 0.32);
  --peiq-shadow-drawer: -24px 0 64px rgba(5, 5, 6, 0.32);
  --peiq-overlay: rgba(5, 5, 6, 0.55);

  /* Geometry (site: .6rem / 1.2rem at a 10px root) */
  --peiq-radius: 6px;
  --peiq-radius-lg: 12px;
  --peiq-radius-pill: 999px;

  /* Spacing (site: --spacer = 1.6rem at a 10px root) */
  --peiq-space-1: 4px;
  --peiq-space-2: 8px;
  --peiq-space-3: 16px;
  --peiq-space-4: 24px;
  --peiq-space-5: 48px;
  --peiq-space-6: 96px;
  --peiq-space-7: 192px;
}
```

### Light theme (complete, exact site variables)

```css
[data-theme="light"] {
  color-scheme: light;

  --peiq-bg: hsl(210, 4%, 95%);
  --peiq-bg-secondary: hsl(210, 4%, 92%);
  --peiq-bg-tertiary: hsl(210, 4%, 89%);
  --peiq-surface: hsl(210, 4%, 98%);
  --peiq-surface-hover: hsl(210, 4%, 99%);

  --peiq-text: hsl(230, 4%, 31%);
  --peiq-text-strong: hsl(230, 4%, 27%);
  --peiq-text-secondary: hsl(230, 4%, 36%);
  --peiq-text-tertiary: hsl(230, 4%, 42%);
  --peiq-link: #0066cc;
  --peiq-link-hover: #004f9e;

  --peiq-border: hsl(210, 4%, 89%);
  --peiq-border-strong: #d3d9df;

  --peiq-btn-color: #4f6275;
  --peiq-btn-bg: #eaedf0;
  --peiq-btn-bg-hover: #f3f5f6;
  --peiq-input-bg: #eaedf0;
  --peiq-input-bg-hover: #f3f5f6;
  --peiq-input-border: #d3d9df;

  --peiq-code: #903d94;
  --peiq-code-bg: rgba(121, 0, 128, 0.04);

  --peiq-success: #6bb125;
  --peiq-success-bg: #dbf4c2;
  --peiq-success-text: #4d8118;
  --peiq-warning: #e4a511;
  --peiq-warning-bg: #faeed1;
  --peiq-warning-text: #896510;
  --peiq-danger: #ee5353;
  --peiq-danger-bg: #fce4e4;
  --peiq-danger-text: #df5353;
  --peiq-info: #13bde7;
  --peiq-info-bg: #d9f5fc;
  --peiq-info-text: #10a2c6;

  --peiq-shadow-card: 0 2px 4px rgba(0, 0, 0, 0.05);
  --peiq-shadow-card-lg: rgba(149, 157, 165, 0.20) 0 8px 24px;
  --peiq-shadow-popover: 0 16px 40px rgba(0, 0, 0, 0.18);
  --peiq-shadow-drawer: -24px 0 64px rgba(0, 0, 0, 0.18);
  --peiq-overlay: rgba(0, 0, 0, 0.35);
  --peiq-brand-soft: rgba(237, 143, 49, 0.12);

  --peiq-checker-a: #e9ecef;
  --peiq-checker-b: #f8f9fa;

  --peiq-text-on-accent: #0b1220;
  --peiq-brand-text: #a84800;
  --peiq-brand-ink: #a84800;
}
```

### Theme system

- `<html data-theme="dark|light">` is the single **effective** switch; `color-scheme`
  matches the theme. The stored preference is `peiq.theme = auto | light | dark`; the
  header button exposes it as `data-mode`. In `auto`, `data-theme` follows the system; in
  `light`/`dark`, it equals the chosen mode.
- `js/theme-init.js` is a tiny **classic** script loaded in `<head>` before the first
  paint. It reads `peiq.theme` (`auto | light | dark`), resolves `auto` with
  `matchMedia('(prefers-color-scheme: dark)')`, and sets `document.documentElement.dataset.theme`.
  The static HTML ships `data-theme="dark"` as a no-JS fallback; the script replaces it
  before paint. No flash of the wrong theme; no inline script (CSP-safe).
- The header toggle is a **3-state button**: `auto → light → dark → auto`. It persists
  `peiq.theme`, updates `data-theme`, `color-scheme`, and
  `meta[name="theme-color"]` (dark `#1c1e22`, light `#f5f5f5`). In `auto`, listen to
  `matchMedia` changes; in manual mode, ignore system changes.
- **Instant switching.** Add `peiq-theme-switching` to `<html>` for one frame to disable
  transitions, set the theme, then remove it in `requestAnimationFrame`. No cross-fade
  between themes, no half-light surfaces.
- **Full parity.** Every theme-sensitive surface, text, border, shadow, input, semantic,
  and checkerboard token is defined in both blocks. Theme-independent accent/brand tokens
  are declared once and intentionally identical. `test/theme.test.js` reads
  `css/tokens.css` and asserts the required token list exists in both `:root` and
  `[data-theme="light"]`. No component-level `[data-theme]` overrides — only tokens.
- Invalid or unavailable `localStorage` falls back to `auto`; a corrupt value is treated
  as `auto`. The `matchMedia` listener is removed/re-added when toggling modes.

**Color rules**

- **Blue is interaction.** Primary buttons, active tabs, focus rings, selected swatches,
  and progress use `--peiq-accent`. Links use `--peiq-link` (accent on dark, a darker
  blue on light for contrast).
- **Orange is brand.** Use `--peiq-brand` for the mark/dot and `--peiq-brand-text` for a
  brand eyebrow or one editorial highlight. Never use it for primary buttons or body
  links.
- Body text is `--peiq-text` on `--peiq-bg`; headings and key values are
  `--peiq-text-strong`.
- Cards use `--peiq-surface` with no border; structure comes from the surface step and
  shadow. Borders are for inputs, dividers, and the header.
- The site uses white text on the blue gradient; PEIQ uses
  `--peiq-text-on-accent` for 4.5:1 contrast. This is a deliberate accessibility fix.
- Light-theme secondary/tertiary text, links, and secondary button text are darker than
  the site’s defaults so 12 px labels still meet 4.5:1. Dark-theme secondary/tertiary
  text is lightened for the same reason; this is recorded in Appendix A.
- One accent per view. Do not import the release page’s per-feature pastel colors
  (pink/purple/green) into the tool; keep blue + orange brand.
- Use `rgba(var(--peiq-accent-rgb), α)` for tints; the RGB variants are defined in
  `:root`. Do not invent new hex values.
- Semantic colors are exact site tokens; they are for status only, never decoration.

**Key contrast pairs (dark theme, approximate)**

| Pair | Ratio | Use |
|---|---:|---|
| `--peiq-text` on `--peiq-bg` | ≈ 8.8:1 | body |
| `--peiq-text-strong` on `--peiq-bg` | ≈ 15:1 | headings |
| `--peiq-text-secondary` on `--peiq-bg` | ≈ 6.7:1 | secondary labels |
| `--peiq-text-tertiary` on `--peiq-bg` | ≈ 5.4:1 | metadata, hints |
| `--peiq-link` on `--peiq-bg` | ≈ 5.8:1 | links |
| `--peiq-brand-text` on `--peiq-bg` | ≈ 6.9:1 | brand eyebrow |
| `--peiq-accent` on `--peiq-bg` | ≈ 5.8:1 | links/icons |
| `--peiq-text-on-accent` on `#47aaf5` | ≈ 7:1 | primary button |
| `#ffffff` on `#47aaf5` | ≈ 2.9:1 | **not** used |
| `--peiq-text` on `--peiq-surface` | ≈ 7.2:1 | card body |
| `--peiq-brand` on `--peiq-bg` | ≈ 6.5:1 | brand mark |

---

## 3. Typography Rules

The site uses **Inter Variable** (`Inter-VariableFont_slnt,wght.ttf`) with a long
system/emoji fallback. PEIQ self-hosts the Latin variable subset
(`assets/fonts/InterVariable-latin.woff2`, ~48 KB) plus `assets/fonts/OFL.txt`, and keeps
the exact fallback. No Google Fonts, no CDN, no external request.

```css
@font-face {
  font-family: "Inter";
  src: url("../assets/fonts/InterVariable-latin.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}

:root {
  --peiq-font-ui: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    "Helvetica Neue", Oxygen, Ubuntu, Cantarell, "Open Sans", Arial, sans-serif,
    "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
  --peiq-font-mono: ui-monospace, Menlo, Monaco, "Cascadia Mono", "Segoe UI Mono",
    "Roboto Mono", "Oxygen Mono", "Ubuntu Monospace", "Source Code Pro", "Fira Mono",
    "Droid Sans Mono", "Courier New", monospace;
}
```

> The site sets `html { font-size: 62.5% }` and expresses sizes in rem. PEIQ uses a
> 16 px root with equivalent rem values (e.g. site `1.8rem` → `1.125rem`) to avoid the
> 62.5% accessibility hack. The rendered sizes are the same.

| Role | Font | Size | Weight | Line Height | Letter Spacing |
|---|---|---|---|---|---|
| Hero / empty-state H1 | UI | `clamp(2.25rem, 5vw, 3.25rem)` (36–52 px; release-page override) | 800 | 1.00 | 0 |
| Section H2 (editorial) | UI | `1.5rem` → `1.75rem` ≥ 900 px | 300 (strong: 800) | 1.00 | 0 |
| App page title / H1 | UI | `1.75rem` (28 px) → `2rem` (32 px) ≥ 900 px | 600 | 1.00 | 0 |
| H3 / panel title | UI | `1.125rem` (18 px) | 600 | 1.00 | 0 |
| H4 | UI | `1.125rem` (18 px) → `1.3125rem` (21 px) ≥ 900 px | 600 | 1.00 | 0 |
| H5 | UI | `1rem` (16 px) → `1.125rem` (18 px) ≥ 900 px | 600 | 1.00 | 0 |
| Body (editorial) | UI | `0.875rem` → `1rem` ≥ 900 px → `1.125rem` ≥ 1220 px | 400 | 1.43 | 0 |
| Body (app controls) | UI | `0.875rem` (14 px) | 400 | 1.43 | 0 |
| Small / metadata | UI | `0.75rem` (12 px) → `0.875rem` (14 px) ≥ 900 px | 400 | 1.43 | 0 |
| Label / eyebrow | UI | `0.75rem` (12 px) | 600 | 1.00 | 0.04em, uppercase |
| Badge | UI | `0.8em` | 400 | 1.00 | 0 |
| Mono / hex / index | Mono | `0.8125rem` (13 px) | 400 | 1.40 | 0 |
| Button | UI | `0.875rem` (14 px) → `1rem` ≥ 900 px | 500 | 1.50rem / 2rem | 0 |

> The release page sets `body.type-release { --fs-hero-title: 5.2rem }` (52 px). PEIQ uses
> that override for the empty state and clamps it down to 36 px on small screens. The
> general site hero scale (3.6/5.5/7.2 rem) is intentionally not used: it would push the
> tool below the fold.

**Typography rules**

- The site’s signature: section headings are **weight 300** with **`<strong>` at weight
  800**. Use it in the empty state and Guide: e.g. “Map to your **palette**”.
- Hero H1 is weight 800, line-height 1. No letter-spacing beyond the font’s own metrics.
- Headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`.
- Margins: headings `margin-bottom: 0.5rem`; paragraphs `margin-bottom: 1rem`.
- App controls use 14 px body for density; editorial surfaces use the site’s 16/18 px
  scale. Do not use 18 px in dense control panels.
- Uppercase only for labels/eyebrows. No uppercase body.
- Numbers in stats/timings use `font-variant-numeric: tabular-nums`; hex uses mono.
- No gradient text, no text-shadow, no decorative outlines. The site’s hero text-shadow
  exists only because it sits on a photo; PEIQ has no photo hero.
- **NEVER use:** Comic Sans, Papyrus, Brush Script, decorative display fonts, script
  fonts, or a serif for UI controls.

**Text decoration decisions**

| Element | Gradient | Shadow | Decision |
|---|---|---|---|
| Hero / empty-state H1 | No | No | Solid `--peiq-text-strong` |
| Section H2 | No | No | Weight 300, `<strong>` 800 |
| H3 / panel title | No | No | Solid |
| Body | No | No | Plain |
| Links | No | No | Blue + underline offset |
| Eyebrow / brand | No | No | Orange uppercase brand label |

---

## 4. Component Stylings

All components use the variables from §2. States are mandatory: default, hover, active,
focus-visible, disabled. The only allowed inline style is a dynamic swatch color via
`--swatch`.

### Global focus

```css
:where(a, button, input, select, textarea, [tabindex]):focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 2px;
}
```

The site uses a 4 px accent outline on accent buttons. PEIQ uses 2 px for dense controls
and 4 px on primary buttons; both are visible on charcoal and light surfaces.

### Buttons

```css
.peiq-btn {
  display: inline-block;
  min-height: 32px;
  padding: 0.25rem 1rem;
  border: 0;
  border-radius: var(--peiq-radius);
  background: var(--peiq-btn-bg);
  color: var(--peiq-btn-color);
  font: 500 0.875rem/1.5rem var(--peiq-font-ui);
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 150ms ease-out,
    color 150ms ease-out,
    transform 80ms ease-out;
}
@media (min-width: 900px) {
  .peiq-btn { font-size: 1rem; line-height: 2rem; }
}
.peiq-btn:hover { background: var(--peiq-btn-bg-hover); }
.peiq-btn:active { transform: scale(0.95); }
.peiq-btn:focus-visible {
  outline: 4px solid var(--peiq-accent);
  outline-offset: 0;
}
.peiq-btn:disabled,
.peiq-btn[aria-disabled="true"] {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.peiq-btn--primary {
  background-color: transparent;
  background-image: var(--peiq-btn-accent-bg);
  box-shadow: var(--peiq-btn-accent-shadow);
  color: var(--peiq-text-on-accent);
}
.peiq-btn--primary:hover {
  background-color: transparent;
  background-image: var(--peiq-btn-accent-bg-hover);
  color: var(--peiq-text-on-accent);
}
.peiq-btn--primary:active {
  background-color: transparent;
  transform: scale(0.95);
}

.peiq-btn--ghost {
  background: transparent;
  color: var(--peiq-text);
}
.peiq-btn--ghost:hover {
  background: var(--peiq-accent-bg);
  color: var(--peiq-accent-hover);
}

.peiq-btn--icon { width: 32px; padding: 0; }
.peiq-btn--danger { color: var(--peiq-danger); }
.peiq-btn--danger:hover { background: var(--peiq-danger-bg); }
```

### Cards and boxes

The site’s `.box` is the reference: surface `#30353b`, radius 12 px, padding 24 px,
subtle shadow, no border.

```css
.peiq-card {
  padding: var(--peiq-space-4);
  border: 0;
  border-radius: var(--peiq-radius-lg);
  background: var(--peiq-surface);
  box-shadow: var(--peiq-shadow-card);
  color: var(--peiq-text);
}
.peiq-card--interactive {
  transition:
    box-shadow 150ms ease-out,
    transform 150ms ease-out;
}
.peiq-card--interactive:hover {
  box-shadow: var(--peiq-shadow-card-lg);
  transform: translateY(-2px);
}
.peiq-card:focus-within {
  outline: 2px solid var(--peiq-accent);
  outline-offset: 2px;
}
.peiq-card--flat { box-shadow: none; }
.peiq-card--elevated { box-shadow: var(--peiq-shadow-card-lg); }
```

### Rail section

The right rail is a stack of `<details>` sections styled as the site’s boxes. Each section
has a 12 px radius and a surface step — no border. Sections are independently
collapsible; **Palette** starts open, and users may open **Dither** at the same time.
The whole rail can be collapsed from the header toggle, which remembers the choice and
gives the 360/340 px column to the stage; the toggle’s `aria-expanded` and label follow
the state.
Export is not part of this settings rail; it has a dedicated left column. QA is not part
of v1.0.
The rail scrolls only when the combined bodies exceed the viewport, so no section blocks
another.

On ≥ 980 px the rail uses compact density: 8 px between sections, 10/16 px summary
padding, 8 px body top inset, 12 px between fields, 8 px between a label and its control,
34 px selects, 30 px buttons, 28 px tabs. The color count is a range plus a 68 px number
field in the same row. At ≤ 599 px the 44 px touch targets from `responsive.css` win.

Small `?` buttons use the tooltip component: an 18 px circle next to a label, a plain
language explanation in a fixed bubble appended to `<body>`, hover/focus on desktop,
tap on touch, and `Esc` or an outside tap to close. The bubble is never clipped by the
scrolling rail.

Sections keep `overflow: hidden` for their rounded card, so the desktop rail MUST use
`grid-auto-rows: max-content`; otherwise grid rows shrink and clip an open section’s
body instead of making the rail scroll.

```css
.peiq-rail-section {
  overflow: hidden;
  border: 0;
  border-radius: var(--peiq-radius-lg);
  background: var(--peiq-surface);
  box-shadow: var(--peiq-shadow-card);
}
.peiq-rail-section > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--peiq-space-2);
  padding: 10px var(--peiq-space-4);
  color: var(--peiq-text-strong);
  font: 600 0.9375rem/1.25 var(--peiq-font-ui);
  cursor: pointer;
  list-style: none;
  user-select: none;
}
.peiq-rail-section > summary::-webkit-details-marker { display: none; }
.peiq-rail-section > summary:hover { background: var(--peiq-surface-hover); }
.peiq-rail-section > summary:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: -2px;
}
.peiq-rail-section__body {
  display: grid;
  gap: 12px;
  padding: 8px var(--peiq-space-4) var(--peiq-space-4);
}
```

### Export panel

Export is its own column to the left of the canvas on desktop and above the canvas on
mobile. It reads as the primary action area: a bright primary indexed-PNG button, quieter
strip, reduced-PNG, and HEX buttons, then strip orientation. The desktop column is
180–220 px, so the canvas keeps its width; the export column spans the canvas and palette
rows, and the palette aligns with the canvas’s left edge below it. The palette editor hint
sits under the export panel at the bottom of that free left column, so changing the hint
text never resizes the canvas.

The format row under the strip toggle keeps its label, select, and Save on one line while
they fit. The Russian **Сохранить** is about 34 px wider than **Save**, so in the 180–220 px
column the row breaks and puts Save on its own line instead of letting the select and the
button overlap; the wrapped button keeps its label width and stays left-aligned. The panel
is clamped to its column, so its content can never paint into the canvas. Height rules use
`svh` with a `vh` fallback line, so a browser without small-viewport units falls back to the
classic viewport height instead of the `min-height` clamp.

```css
.peiq-workspace {
  display: grid;
  grid-template-columns: clamp(180px, 14vw, 220px) minmax(0, 1fr) 360px;
  grid-template-areas:
    "toolbar toolbar rail"
    "export canvas rail"
    "export palette rail"
    "status status rail";
}
.peiq-export-column {
  grid-area: export;
  display: grid;
  grid-template-rows: max-content minmax(0, 1fr);
  gap: var(--peiq-space-2);
  align-content: start;
}
.peiq-export-panel {
  position: relative;
  align-self: start;
  display: grid;
  gap: var(--peiq-space-2);
  padding: calc(var(--peiq-space-3) + 6px) var(--peiq-space-4) var(--peiq-space-3);
  border-radius: var(--peiq-radius-lg);
  background: var(--peiq-surface);
  box-shadow: var(--peiq-shadow-card);
}
.peiq-export-bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--peiq-space-2);
}
.peiq-palette-hint {
  align-self: end;
  display: grid;
  gap: var(--peiq-space-1);
  padding: var(--peiq-space-3);
  border: 1px solid var(--peiq-border);
  border-radius: var(--peiq-radius-lg);
  background: var(--peiq-bg-secondary);
}
.peiq-download-result__file {
  display: grid;
  gap: 6px;
}
```

Below 980 px the export column disappears as a box and its children join the one-column
flow in this order: export, toolbar, canvas, palette, hint, status, settings. The export
panel returns to the horizontal wrapping layout.

While an export runs, a 4 px indeterminate bar sits pinned to the top edge of the panel and
the stage name moves to the status bar, so the panel never adds or removes a row; the bar
becomes a static half-opacity line under `prefers-reduced-motion`. The validated block from
the previous export stays mounted and inert while the new one runs, so the panel does not
collapse and reopen on every save. All export buttons are disabled, the panel gets
`aria-busy="true"`, and only one export can run at a time; a second click is ignored until
the first completes or is cancelled by a settings or image change. After validation, each
result file shows **Save file** and **Copy** in the same result block, and the new Save link
wears one short pulse: a `--peiq-brand` layer fades into the button's normal fill over about
420 ms after a third of the animation holds at full opacity, so the save is confirmed at the
button itself. Copy uses the already validated bytes: PNG exports go to the clipboard as
`image/png`, palette files are copied as text. Saving remains a real link and is never
replaced by copy; an unavailable or denied clipboard write reports it and points back to
Save.

### Palette strip and sort bar

The palette card contains a compact bar and the swatches. The sort select controls the
swatch order, the HEX list, and the exported strip. It shows one row per family: source,
manual, hue grouped, hue perceptual, lightness, perceptual smooth, perceptual color path,
and perceptual flow. A compact arrow button in the same `.peiq-sort-control` row flips hue,
hue perceptual, and lightness between dark→light and light→dark; it is disabled for
fixed-direction orders. Below 600 px the row takes the full bar width and the visible
"Sort" label becomes screen-reader-only, so the longer Russian labels still fit without
horizontal overflow. The bar also carries the undo/redo icon buttons: the history covers
palette edits and settings changes, so the controls stay reachable when Edit is off. Edit
is a pressed-toggle button with a fixed label; switching
its label to Done rewrapped the bar and resized the canvas. Its editor row lives in a
0fr/1fr grid slot that opens over 150 ms, so the canvas refits in step instead of jumping.
The editor uses an icon-only Pick button; when Pick is armed, both Pick and Edit switch to
the accent background and an inset accent ring instead of relying on the hint alone. Add,
Remove, and Lock are icon-only buttons with action labels: Add is a plus, Remove a trash
can, and Lock shows an open or closed padlock. Lock uses the same accent pressed state while
the selected entry is locked. The HEX field has a fixed 7.5 rem width so the controls stay
grouped on the left instead of stretching across the card; an icon copy button next to it
copies the value shown in the field without a manual selection, and reports the copied
value in the usual toast. Clicking any empty part of the palette card, not only the strip,
clears the selection; controls and swatches keep their own action. In Edit mode the swatches
take a grab cursor and reorder by drag: the grabbed
swatch drops to 45% opacity and the target slot shows a 3 px `--peiq-accent` bar in the
4 px gap, so the strip never reflows mid-gesture; the swatch keeps its normal size and the
selected ring stays on the entry that was picked up. Touch keeps the arrow buttons, because
a drag there would fight the strip's own scrolling.

A color that already exists is never duplicated: Add, Apply, or a marker drag that matches
an existing entry selects that entry, scrolls it into view, and plays one 1.2 s ring pulse
from the accent ring through a 4 px `--peiq-brand` ring and back, while the toast names the
position. The pulse ends on the selected ring, so the swatch reads as selected afterwards;
under `prefers-reduced-motion` it is a static 3 px brand ring with no animation.

The preview button between redo and Edit opens the current palette full screen and read-only.
The header carries no title and no band of its own: it is transparent, so the user-chosen
`--peiq-preview-bg` (default `#808080`, plus `#767676` and a custom picker) runs behind
the controls. The controls sit in two floating `--peiq-surface` chips instead of a full-width
bar, so their labels stay legible on any field: the left chip holds **Layout**, **Per row**,
and **Labels**, the right one the Background presets and picker, with the close button last.
**Layout** is a three-way segmented control: Row keeps one strip, Column stacks one color per
row, and Grid wraps the palette. In Grid, **Per row** offers Auto plus 2–32 columns. Auto
keeps a square-ish grid when it fits and adds columns until the whole palette is visible
without scrolling, so the tiles stay as large as possible; with captions on it keeps every
cell at least 56 px, which means a 256-color palette with captions scrolls instead of dropping
them. An explicit count is capped by the palette size. The
**Labels** checkboxes show the hex and the RGB triple independently under each color. Captions
are plain `--peiq-font-mono` text at 11 px with no chip of their own, because the field behind
them is user-chosen: a small color swatch next to the toggles sets the caption color, black by
default, and the choice persists with the rest of the layout. A caption is a button: clicking
the HEX line copies the hex, clicking the RGB line copies the space-separated triple, and both
show a hover underline and a focus ring so the affordance is reachable without a pointer. A
narrow cell lets the RGB triple wrap at its spaces, and below about 56 px per color the caption
steps aside instead of breaking digits, while each swatch keeps both values in its `aria-label`.
Both swatch buttons open an in-page picker instead of the browser's color dialog, which cannot
be styled and reads as a light rectangle from another application: a 232 px `--peiq-surface`
popover with `--peiq-shadow-popover` holding a square saturation/value field with a two-tone
ring marker, a hue ramp, and a hex field. It opens under its swatch, clamps to the viewport,
repositions on resize, and closes on an outside click, `Esc`, or focus leaving; while it is
open, `Esc` closes the picker only. Arrow keys move the field marker, the hue ramp and hex
field are native controls, and an invalid hex reverts. Row mode fixes the color block at
`--preview-block-height: clamp(140px, 40vh, 440px)` and adds the caption below it, so
turning captions on never squashes the block; Column and Grid scroll inside the stage. Each
color block fills 87% of its slot, leaving a gap of about 15% of the block width between
neighboring colors in both axes, with a matching half-inset at the strip ends. In Grid the
block is always square and the cell grows downward for the caption; a grid that fits the
stage is centered both ways and starts at the top only when it has to scroll. In Row the
RGB triple is a column of three channels, which keeps narrow columns tidy. Tiles stop
growing at 220 px so a small palette does not become half-screen squares. Desktop controls
are 26–32 px; below 600 px the visible Background label becomes screen-reader-only, the
segmented buttons are 40 px, and presets, picker, and close are 44 px. Below 600 px the
option tray also collapses behind a **Settings** button in the same row as the close button:
the preview opens with only that row, so the palette keeps the screen, and the button expands
the tray in place. The expanded tray merges the per-row count and the caption controls onto
one line, since the caption label is self-evident from HEX and RGB. The overlay covers the
page, locks body scroll, traps Tab (including the select), and closes on `Esc`, the close
button, or a backdrop click.

```css
.peiq-palette-panel {
  display: grid;
  gap: var(--peiq-space-2);
  padding: var(--peiq-space-3) var(--peiq-space-4);
  border-radius: var(--peiq-radius-lg);
  background: var(--peiq-surface);
  box-shadow: var(--peiq-shadow-card);
}
.peiq-palette-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  min-width: 0;
  gap: var(--peiq-space-2);
}
.peiq-palette-bar > .peiq-label { margin-right: auto; }
.peiq-sort-control {
  display: inline-flex;
  align-items: center;
  gap: var(--peiq-space-1);
}
.peiq-palette-sort {
  display: inline-flex;
  align-items: center;
  gap: var(--peiq-space-2);
}
.peiq-sort-direction__icon {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.peiq-sort-direction[data-direction='desc'] .peiq-sort-direction__icon {
  transform: rotate(180deg);
}
.peiq-palette-preview {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  background: var(--peiq-preview-bg, var(--peiq-bg-secondary));
}
.peiq-palette-preview__bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--peiq-space-2);
  padding: var(--peiq-space-2) var(--peiq-space-4);
}
.peiq-palette-preview__options,
.peiq-palette-preview__background {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--peiq-space-2) var(--peiq-space-4);
  padding: 4px 8px;
  border-radius: var(--peiq-radius);
  background: var(--peiq-surface);
}
.peiq-palette-preview__background {
  gap: var(--peiq-space-2);
  margin-left: auto;
}
.peiq-palette-preview__preset {
  width: 28px;
  height: 28px;
  border: 1px solid var(--peiq-border-strong);
  border-radius: var(--peiq-radius);
  background: var(--swatch);
}
.peiq-palette-preview__preset[aria-pressed='true'] {
  box-shadow: 0 0 0 2px var(--peiq-focus);
}
.peiq-palette-preview__color {
  width: 32px;
  height: 32px;
  padding: 2px;
  border: 1px solid var(--peiq-border-strong);
  border-radius: var(--peiq-radius);
  background: var(--peiq-surface);
}
.peiq-palette-preview__stage {
  display: flex;
  align-items: center;
  min-height: 0;
  overflow: hidden;
}
.peiq-palette-preview__strip {
  display: flex;
  width: 100%;
  --preview-block-height: clamp(140px, 40vh, 440px);
}
.peiq-palette-preview__swatch {
  display: grid;
  grid-template-rows: var(--preview-block-height) auto;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}
.peiq-palette-preview__swatch::before {
  content: '';
  grid-row: 1;
  margin-inline: 6.5%;
  background: var(--swatch);
}
.peiq-palette-preview__labels {
  grid-row: 2;
  justify-self: center;
  max-width: 100%;
  margin-top: 4px;
  color: var(--peiq-preview-label);
  font: 400 0.6875rem/1.35 var(--peiq-font-mono);
}
.peiq-select--compact {
  width: auto;
  min-height: 32px;
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
}
.peiq-palette-pick[aria-pressed="true"],
.peiq-palette-edit[aria-pressed="true"],
.peiq-palette-lock[aria-pressed="true"] {
  background: var(--peiq-accent-bg-hover);
  color: var(--peiq-accent);
  box-shadow: inset 0 0 0 1px var(--peiq-accent);
}
.peiq-palette-editor .peiq-input {
  flex: 0 0 7.5rem;
  width: 7.5rem;
  max-width: 100%;
}
.peiq-palette-tool__icon {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.peiq-palette-lock[aria-pressed="false"] .peiq-palette-lock__closed,
.peiq-palette-lock[aria-pressed="true"] .peiq-palette-lock__open { display: none; }
.peiq-palette-editor-slot {
  display: grid;
  grid-template-rows: 0fr;
  overflow: hidden;
  transition: grid-template-rows var(--peiq-dur) var(--peiq-ease);
}
.peiq-palette-editor-slot.is-open { grid-template-rows: 1fr; }
.peiq-palette-strip {
  display: flex;
  flex-wrap: wrap;
  gap: var(--peiq-space-1);
  min-height: 32px;
}
.peiq-color-usage {
  display: flex;
  height: 8px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--peiq-bg-tertiary);
}
.peiq-color-usage__seg {
  flex: var(--usage, 1) 1 0;
  background: var(--swatch);
}
```

Sort options: source order, manual order, hue grouped, hue perceptual, lightness,
perceptual smooth, perceptual color path, and perceptual flow. A direction button flips
hue and lightness between dark→light and light→dark. Hue sorting groups similar hues
(circular order) and keeps the requested lightness direction inside each group; hue
perceptual may reverse a band so neighboring bands join at their closest ends.

### Empty state / hero

The site’s `.hero` is 480–560 px tall (30–35 spacers), sits under the 52 px navbar, and
uses white text. PEIQ uses the same metrics **only when no image is loaded**; after load,
the hero collapses into a compact drop bar so the tool stays above the fold. No photo
background: use a canvas-generated palette mosaic or the CSS gradients below.

```css
.peiq-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: calc(100svh - var(--peiq-header-height));
  min-height: 480px;
  max-height: 560px;
  padding: var(--peiq-space-5) var(--peiq-space-3);
  text-align: center;
  color: var(--peiq-text-strong);
  background:
    radial-gradient(1200px 600px at 50% 0%, var(--peiq-brand-soft), transparent 60%),
    radial-gradient(900px 500px at 20% 100%, var(--peiq-accent-bg), transparent 60%),
    var(--peiq-bg);
  border-bottom: 1px solid var(--peiq-border-strong);
}
@media (min-width: 980px) {
  /* Desktop fills the shell height; the negative margins make the glow full-bleed
     so it is not clipped at the 1600 px shell edge on wide monitors. */
  .peiq-hero {
    height: auto;
    max-height: none;
    margin-inline: calc(50% - 50vw);
  }
}
.peiq-hero__title {
  margin: 0 0 var(--peiq-space-2);
  font: 800 clamp(2.25rem, 5vw, 3.25rem) / 1 var(--peiq-font-ui);
  text-wrap: balance;
}
.peiq-hero__subtitle {
  max-width: 62rem;
  margin: 0 auto var(--peiq-space-4);
  color: var(--peiq-text);
  font-size: 1.3125rem;
  line-height: 1.33;
}
@media (min-width: 900px) {
  .peiq-hero__subtitle { font-size: 1.5rem; line-height: 1.17; }
}
.peiq-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--peiq-space-3);
  justify-content: center;
}
```

### Header

Minimal by design: brand on the left; only the settings-rail toggle, language toggle, theme
toggle, and Help on the right. No nav links, mode tabs, download buttons, account controls,
or secondary subbar. Mode and export live in the right rail; image actions live in the
stage toolbar. The rail toggle appears once an image is loaded and collapses the settings
column, handing its width to the stage.

```css
.peiq-header {
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: var(--peiq-space-3);
  height: var(--peiq-header-height);
  padding: 0 var(--peiq-space-3);
  background: var(--peiq-bg);
  border-bottom: 1px solid var(--peiq-border-strong);
}
.peiq-header--scrolled { box-shadow: var(--peiq-shadow-card); }

.peiq-header__brand {
  position: relative;
  display: inline-flex;
  align-items: center;
}
/* The 26 px mark keeps a 44 px touch target without shifting the logo. */
.peiq-header__brand::after {
  position: absolute;
  inset: -9px;
  content: "";
}
.peiq-header__mark {
  display: block;
  flex: none;
  width: 26px;
  height: 26px;
}
.peiq-header__actions {
  display: flex;
  align-items: center;
  gap: var(--peiq-space-1);
  margin-left: auto;
}
```

The visible brand is the PEIQ mark only; the link's accessible label names the home page.
The `PEIQ` wordmark and full product name stay in the document title and metadata, not in
the header.

### Theme toggle

A single icon button cycles **auto → light → dark → auto**. The icon shows the current
mode (half-circle / sun / moon); the accessible label names both the mode and the next
action. No dropdown, no extra buttons.

```css
.peiq-theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--peiq-radius);
  background: transparent;
  color: var(--peiq-text-secondary);
  cursor: pointer;
  transition: color 150ms ease-out, background-color 150ms ease-out;
}
.peiq-theme-toggle:hover {
  color: var(--peiq-text-strong);
  background: var(--peiq-surface-hover);
}
.peiq-theme-toggle:active { transform: scale(0.95); }
.peiq-theme-toggle:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 2px;
}
.peiq-theme-toggle[data-mode="auto"] { color: var(--peiq-text); }
.peiq-theme-toggle__icon {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
```

Example labels:

| Mode | Icon | `aria-label` |
|---|---|---|
| `auto` | half-circle | “Theme: automatic (follows system). Activate for light theme.” |
| `light` | sun | “Theme: light. Activate for dark theme.” |
| `dark` | moon | “Theme: dark. Activate for automatic theme.” |

### Language toggle

A compact text button sits next to the theme toggle and cycles **auto → en → ru**. It
shows `AUTO` / `АВТО`, `EN`, or `RU` in 11 px bold type, with a 40 px minimum width and
the same 32 px height, hover, active, and focus tokens as the theme toggle. No dropdown.

`peiq.locale` stores `auto | en | ru`; `auto` follows `navigator.languages`, while manual
modes persist. The effective locale is written to `<html lang>` and `data-locale` before
paint by `js/theme-init.js`. The accessible label names the mode, the effective language,
and the next action. Both languages use the same layout; no per-language component
overrides.

### Links

```css
.peiq-link {
  color: var(--peiq-link);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
  transition: color 150ms ease-out;
}
.peiq-link:hover { color: var(--peiq-link-hover); }
.peiq-link:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 2px;
}
.peiq-link--brand { color: var(--peiq-brand); }
.peiq-link--brand:hover { color: var(--peiq-brand); filter: brightness(1.1); }
```

### Badges

```css
.peiq-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  padding: 0.35em 0.5em;
  border: 1px solid var(--peiq-bg-secondary);
  border-radius: var(--peiq-radius);
  background: var(--peiq-bg-secondary);
  color: var(--peiq-text);
  font: 400 0.8em/1 var(--peiq-font-ui);
  white-space: nowrap;
}
.peiq-badge--accent {
  color: var(--peiq-accent-text);
  background: var(--peiq-accent-bg);
  border-color: var(--peiq-accent-bg-hover);
}
.peiq-badge--success {
  color: var(--peiq-success-text);
  background: var(--peiq-success-bg);
  border-color: var(--peiq-success-bg);
}
.peiq-badge--warning {
  color: var(--peiq-warning-text);
  background: var(--peiq-warning-bg);
  border-color: var(--peiq-warning-bg);
}
.peiq-badge--danger {
  color: var(--peiq-danger-text);
  background: var(--peiq-danger-bg);
  border-color: var(--peiq-danger-bg);
}
```

### Inputs and selects

The site’s form control: 2 px border in the input background, radius 6 px, subtle focus
ring. PEIQ keeps that and uses readable text (the site’s base style hard-codes a dark text
color that is wrong in dark mode).

```css
.peiq-field { display: grid; gap: var(--peiq-space-2); }

.peiq-label {
  color: var(--peiq-text-tertiary);
  font: 600 0.75rem/1 var(--peiq-font-ui);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.peiq-input,
.peiq-select {
  width: 100%;
  min-height: 40px;
  padding: 0.375rem 0.75rem;
  border: 2px solid var(--peiq-input-border);
  border-radius: var(--peiq-radius);
  background: var(--peiq-input-bg);
  color: var(--peiq-text);
  font: 400 0.875rem/1.5 var(--peiq-font-ui);
  transition: border-color 150ms ease-in-out, box-shadow 150ms ease-in-out;
}
.peiq-input:hover,
.peiq-select:hover {
  border-color: var(--peiq-input-bg-hover);
  background: var(--peiq-input-bg-hover);
}
.peiq-input:focus-visible,
.peiq-select:focus-visible {
  outline: 0;
  border-color: var(--peiq-accent);
  box-shadow: 0 0 0 2px var(--peiq-accent-bg-hover);
}
.peiq-input:disabled,
.peiq-select:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.peiq-range {
  width: 100%;
  min-height: 32px;
  accent-color: var(--peiq-accent);
}
.peiq-range:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 4px;
}
.peiq-check {
  width: 18px;
  height: 18px;
  accent-color: var(--peiq-accent);
}
```

### Tabs / pills

The site’s active pill is a solid accent fill with white text. PEIQ uses the same shape and
blue fill, with dark text for contrast.

```css
.peiq-tabs {
  display: inline-flex;
  gap: 2px;
  padding: 4px;
  border-radius: var(--peiq-radius);
  background: var(--peiq-bg-tertiary);
}
.peiq-tab {
  min-height: 32px;
  padding: 0 var(--peiq-space-3);
  border: 0;
  border-radius: var(--peiq-radius);
  background: transparent;
  color: var(--peiq-text-secondary);
  font: 500 0.875rem/1 var(--peiq-font-ui);
  cursor: pointer;
  transition: color 150ms ease-out, background-color 150ms ease-out;
}
.peiq-tab:hover {
  color: var(--peiq-text-strong);
  background: var(--peiq-accent-bg);
}
.peiq-tab[aria-selected="true"] {
  color: var(--peiq-text-on-accent);
  background: var(--peiq-accent);
}
.peiq-tab:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 2px;
}
.peiq-tab:disabled { opacity: 0.55; cursor: not-allowed; }
```

### Palette swatches

```css
.peiq-swatch {
  position: relative;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: var(--peiq-radius);
  background: var(--swatch, var(--peiq-surface-hover));
  cursor: pointer;
  transition:
    transform 150ms ease-out,
    box-shadow 150ms ease-out;
}
.peiq-swatch:hover {
  transform: scale(1.06);
}
.peiq-swatch:active { transform: scale(0.98); }
.peiq-swatch:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 2px;
}
.peiq-swatch[aria-pressed="true"],
.peiq-swatch--selected {
  box-shadow: 0 0 0 2px var(--peiq-accent);
}
.peiq-swatch:disabled { opacity: 0.55; cursor: not-allowed; }
```

> Dynamic swatch color: `element.style.setProperty('--swatch', hex)`. This is the only
> permitted inline style. Never write a color literal into a component stylesheet.

### Drawer and popover

The site’s dark theme boxes are matte and shadowed; the Help drawer follows that, not a
light “paper” sheet. The drawer sits below the full-screen palette preview
(`z-index: 60` against `70`), so opening Help leaves the preview first; the drawer is never
left open behind the overlay.

```css
.peiq-drawer {
  position: fixed;
  inset: 0 0 0 auto;
  z-index: 60;
  width: min(680px, 92vw);
  overflow: auto;
  background: var(--peiq-bg);
  color: var(--peiq-text);
  border-left: 1px solid var(--peiq-border-strong);
  box-shadow: var(--peiq-shadow-drawer);
  transform: translateX(100%);
  transition: transform 250ms ease-out;
}
.peiq-drawer[data-open="true"] { transform: translateX(0); }
/* The drawer bar is the page header's twin: same height, padding, and title scale,
   so the two bottom borders form one line while the sheet is open. */
.peiq-drawer__header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--peiq-space-2);
  height: var(--peiq-header-height);
  padding: 0 var(--peiq-space-4);
  background: var(--peiq-bg);
  border-bottom: 1px solid var(--peiq-border-strong);
}
.peiq-drawer__title {
  margin: 0;
  color: var(--peiq-text-strong);
  font-size: 1.125rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.01em;
}
.peiq-drawer a { color: var(--peiq-link); }
.peiq-drawer__body {
  padding: var(--peiq-space-4);
  font-size: 1rem;
  line-height: 1.6;
}
.peiq-drawer__body strong {
  color: var(--peiq-text-strong);
  font-weight: 600;
}
.peiq-drawer__details {
  margin-top: var(--peiq-space-4);
  border-top: 1px solid var(--peiq-border);
}
.peiq-drawer__summary {
  padding-top: var(--peiq-space-3);
  color: var(--peiq-text-strong);
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.3;
  cursor: pointer;
}
.peiq-drawer__summary:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 2px;
}
```

**Help guide.** The drawer body is a guide, not a settings form. Sections are separated by
a `1px` `--peiq-border` rule with `--peiq-space-4` above and `--peiq-space-3` below; the
heading is `1.25rem/1.15` at weight `300` in `--peiq-text-strong`, with a two-digit marker
at `0.6875rem/800` in `--peiq-brand-text`. A `1.0625rem/1.45` weight-`600` lead opens each
section; body copy is `0.9375rem/1.6` at a `68ch` measure. Key modes and values reuse
`.peiq-badge`; the workflow is a badge row, the five extractors and resize facts are
`--peiq-bg-secondary` cards with `--peiq-border` and `--peiq-radius`, the perceptual orders
are a three-column term grid, steps use `1.5rem` accent circles, and lists use a `5px`
brand dot. Cards stack below `600px`; the method grid's last card spans both columns on
desktop, and the workflow drops its arrows below `480px`. Use spacing and color tokens
only.

```css
.peiq-popover {
  z-index: 50;
  max-width: 320px;
  padding: var(--peiq-space-3);
  background: var(--peiq-surface);
  color: var(--peiq-text);
  border: 1px solid var(--peiq-border-strong);
  border-radius: var(--peiq-radius-lg);
  box-shadow: var(--peiq-shadow-popover);
  font: 400 0.875rem/1.5 var(--peiq-font-ui);
}
```

### Stats, status, toasts

```css
.peiq-stat { display: grid; gap: 2px; }
.peiq-stat__value {
  color: var(--peiq-text-strong);
  font: 600 1.25rem/1.1 var(--peiq-font-ui);
  font-variant-numeric: tabular-nums;
}
.peiq-stat__label {
  color: var(--peiq-text-tertiary);
  font: 600 0.75rem/1 var(--peiq-font-ui);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.peiq-stat--warning .peiq-stat__value { color: var(--peiq-warning-text); }
.peiq-stat--error .peiq-stat__value { color: var(--peiq-danger-text); }

.peiq-toast {
  display: flex;
  align-items: center;
  gap: var(--peiq-space-2);
  padding: var(--peiq-space-2) var(--peiq-space-3);
  background: var(--peiq-surface);
  color: var(--peiq-text);
  border: 1px solid var(--peiq-border-strong);
  border-radius: var(--peiq-radius);
  box-shadow: var(--peiq-shadow-card-lg);
  font: 400 0.875rem/1.43 var(--peiq-font-ui);
}
.peiq-toast--success { border-color: var(--peiq-success); }
.peiq-toast--warning { border-color: var(--peiq-warning); }
.peiq-toast--error { border-color: var(--peiq-danger); }
```

### Status line

A single compact line under the palette strip; it is not a footer bar and has no buttons.
It reports dimensions, unique colors, stage/progress, timings, and export validation.

```css
.peiq-statusbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--peiq-space-2);
  min-height: 24px;
  padding: 0 4px;
  color: var(--peiq-text-tertiary);
  font: 400 0.75rem/1.35 var(--peiq-font-ui);
}
.peiq-statusbar__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.peiq-statusbar__item strong {
  color: var(--peiq-text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
```

### Table

```css
.peiq-table {
  width: 100%;
  border-collapse: collapse;
  background: var(--peiq-surface);
  font: 400 0.875rem/1.43 var(--peiq-font-ui);
}
.peiq-table th {
  padding: var(--peiq-space-2);
  color: var(--peiq-text-tertiary);
  border-bottom: 1px solid var(--peiq-bg-secondary);
  font: 600 0.75rem/1 var(--peiq-font-ui);
  letter-spacing: 0.04em;
  text-align: left;
  text-transform: uppercase;
}
.peiq-table td {
  padding: var(--peiq-space-2);
  border-bottom: 1px solid var(--peiq-bg-secondary);
}
.peiq-table tbody tr:hover td { background: var(--peiq-bg); }
```

### Canvas frame

```css
.peiq-canvas-frame {
  position: relative;
  min-height: 320px;
  overflow: hidden;
  border: 1px solid var(--peiq-border-strong);
  border-radius: var(--peiq-radius-lg);
  background-color: var(--peiq-checker-a);
  background-image: repeating-conic-gradient(
    var(--peiq-checker-b) 0% 25%,
    var(--peiq-checker-a) 0% 50%
  );
  background-size: 24px 24px;
}
.peiq-canvas-frame canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.peiq-canvas-frame--pixelated canvas { image-rendering: pixelated; }
```

### Footer

The footer is a compact single row: privacy statement, version, and the saved-session
action on the left, GPL and GitHub repository links on the right. It is 33 px tall at
1280 px and never takes a whole screen block. **Forget saved session** is a quiet
underlined text button there, not a filled destructive button; it opens the confirmation
dialog below. On phones it gets a 44 px touch target.

```css
.peiq-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 24px;
  padding: 8px 24px;
  border-top: 1px solid var(--peiq-border-strong);
  background: var(--peiq-bg);
  color: var(--peiq-text-tertiary);
  font: 400 0.75rem/1.35 var(--peiq-font-ui);
}
.peiq-footer__links { display: flex; flex-wrap: wrap; gap: 16px; }
.peiq-footer a { color: var(--peiq-text-secondary); }
.peiq-footer a:hover { color: var(--peiq-link); }
.peiq-footer__session {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  margin-inline-start: 8px;
}
.peiq-footer__session::before { content: '·'; margin-inline-end: 4px; }
.peiq-footer__session-status:empty { display: none; }
.peiq-footer__forget {
  display: inline-flex;
  align-items: center;
  padding: 4px 0;
  margin: -4px 0;
  border: 0;
  background: none;
  color: var(--peiq-text-secondary);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.peiq-footer__forget:hover { color: var(--peiq-danger-text); }
.peiq-footer__forget:focus-visible {
  outline: 2px solid var(--peiq-focus);
  outline-offset: 2px;
  border-radius: 2px;
}
```

### Confirmation dialog

The saved-session confirmation uses the native `<dialog>` element with `showModal()`, so
the browser supplies the focus trap, `Esc` cancel, and focus return. Cancel is focused by
default; Forget uses the danger fill. The backdrop is `--peiq-overlay`.

```css
.peiq-confirm {
  width: min(420px, calc(100vw - 32px));
  max-width: calc(100vw - 32px);
  margin: auto;
  padding: 0;
  border: 1px solid var(--peiq-border-strong);
  border-radius: var(--peiq-radius-lg);
  background: var(--peiq-surface);
  color: var(--peiq-text);
  box-shadow: var(--peiq-shadow-popover);
}
.peiq-confirm::backdrop { background: var(--peiq-overlay); }
.peiq-confirm__form { padding: 24px; }
.peiq-confirm__title {
  margin: 0 0 8px;
  color: var(--peiq-text-strong);
  font-size: 1.0625rem;
  line-height: 1.3;
}
.peiq-confirm__text {
  margin: 0 0 24px;
  color: var(--peiq-text-secondary);
  font-size: 0.875rem;
  line-height: 1.5;
}
.peiq-confirm__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
```

### Keyboard hint

```css
.peiq-kbd {
  display: inline-block;
  padding: 2px 6px;
  background: var(--peiq-bg-tertiary);
  color: var(--peiq-text-secondary);
  border: 1px solid var(--peiq-border-strong);
  border-bottom-width: 2px;
  border-radius: 4px;
  font: 600 0.75rem/1 var(--peiq-font-mono);
}
```

---

## 5. Layout Principles

**Layout model (PaletteForge-like, cleaned up)**

- **Empty state:** full-width hero with the drop zone; no rail.
- **Loaded state:** **three columns** – a narrow export column, the stage (canvas +
  palette strip + status), and a 360/340 px right rail (palette settings, dither). The
  export column spans the canvas and palette rows; the palette aligns with the canvas’s
  left edge. Below 980 px the order is toolbar, export, canvas, palette, settings.
- **Header:** 52 px (48 px below 980 px); brand left; language toggle, theme toggle, and
  Help right. No subbar, no nav links, no download button in the header.
- Stage actions (change image, zoom, fit, original) live in the stage toolbar. On desktop
  the toolbar row is 28 px with 28 px icon buttons; below 600 px the controls return to
  44 px touch targets and the row wraps instead of overflowing. Two stage-view buttons
  close the row: **Full screen** lifts the
  canvas over the viewport with the header, footer, export column, palette, settings, and
  status hidden, and its exit control sits inside the frame at 12 px from the top-right
  corner at 32 px (44 px on touch); **Hide canvas** removes the frame and its zoom and
  Original controls, and the palette takes the freed row: the palette card moves up beside
  the export panel so both cards start on the same top edge, and the swatch strip grows into
  the freed height instead of keeping its normal fixed-height scroll box. Both are pressed
  toggles that return on a second press, on the exit control, or on `Esc`, and neither is
  stored, so a reload starts in the normal frame.
- The palette strip sits directly under the canvas, and the status line sits under the
  palette in the same stage column; it reports dimensions, unique colors, timings, and
  export validation. The line keeps its content and height while a preview runs.
- The rail is a stack of collapsible sections, not tabs; the Extract/Map mode switch lives
  inside the Palette section.

**Container**

- Max width: **1600 px** (site value).
- Padding: **16 px** mobile, **24 px** ≥ 980 px.
- Empty-state subtitle: max **62rem** (620 px); content centered.
- Editorial reading width: **840 px** for Guide sections.

```css
.peiq-shell {
  width: min(100%, 1600px);
  margin-inline: auto;
  padding-inline: 16px;
}
@media (min-width: 980px) {
  .peiq-shell { padding-inline: 24px; }
}

.peiq-workspace {
  display: grid;
  /* Shipped desktop grid: export, stage, rail. */
  grid-template-columns: clamp(180px, 14vw, 220px) minmax(0, 1fr) 360px;
  gap: var(--peiq-space-2);
  align-items: start;
  min-height: calc(100svh - var(--peiq-header-height));
}
@media (min-width: 980px) and (max-width: 1219px) {
  .peiq-workspace { grid-template-columns: 180px minmax(0, 1fr) 340px; }
}
@media (max-width: 979px) {
  .peiq-workspace { grid-template-columns: 1fr; }
}

.peiq-stage {
  min-width: 0;
  display: grid;
  gap: var(--peiq-space-3);
  align-content: start;
}

.peiq-rail {
  position: sticky;
  top: 80px;
  min-width: 0;
  max-height: calc(100svh - var(--peiq-header-height) - 32px);
  overflow: auto;
  padding-right: 4px;
  display: grid;
  gap: var(--peiq-space-3);
  align-content: start;
}
@media (max-width: 979px) {
  .peiq-rail { position: static; max-height: none; overflow: visible; }
}
```

**Spacing scale (exact site values)**

| Token | Value |
|---|---:|
| `--peiq-space-1` | 4 px |
| `--peiq-space-2` | 8 px |
| `--peiq-space-3` | 16 px |
| `--peiq-space-4` | 24 px |
| `--peiq-space-5` | 48 px |
| `--peiq-space-6` | 96 px |
| `--peiq-space-7` | 192 px |
| `--peiq-header-height` | 52 px desktop / 48 px below 980 px |

| Context | Value |
|---|---|
| App panel gap | 8 px desktop / 16 px mobile |
| Card padding | 24 px |
| Editorial section padding | 96 px desktop / 48 px tablet / 24 px mobile |
| Control vertical rhythm | 8–16 px |
| Button padding | 4 px 16 px |

**Grid**

- The stage is a single column: canvas → palette strip → status line.
- The rail is a single column of collapsible sections; never nest complex grids inside it.
- The palette strip wraps; up to 256 swatches; it scrolls rather than widening the stage.
- Grid children use `min-width: 0`; the canvas never causes horizontal overflow.
- The empty-state hero spans the viewport width and is hidden once an image is loaded;
  its content stays inside the shell, and the glow is never clipped at the shell edge.

---

## 6. Depth & Elevation

The site’s depth is mostly surface steps + subtle shadows, not borders on everything.

| Level | Treatment | Use |
|---|---|---|
| Flat | No shadow; surface step | App panels, tables, inline groups |
| Standard | `0 2px 4px rgba(0,0,0,.05)` | Cards, boxes |
| Large | `rgba(5,5,6,.20) 0 8px 24px` | Elevated cards, toasts, popovers |
| Popover | `0 16px 40px rgba(5,5,6,.32)` | Info popovers, menus |
| Drawer | `-24px 0 64px rgba(5,5,6,.32)` | Help drawer |
| Accent button | Site’s blue triple shadow | Primary CTA only |
| Focus | 2 px blue ring; 4 px on primary buttons | All interactive elements |

Rules:

- Cards use `--peiq-surface` with **no border**; do not add a 1 px outline to every box.
- Hover feedback is a surface/background change or a shadow step; not a neon glow.
- Borders are reserved for inputs, dividers, header, and canvas edges.
- Do not put the large shadow on every card; it is for elevated/floating surfaces.

---

## 7. Animation & Interaction

**Motion philosophy:** state changes, not decoration. Animate opacity, transform, color,
and border. Never animate layout. The canvas is the only spectacle.

**Tier:** **L1** for the app. Editorial reveal is allowed only in the empty state and
Guide.

**Exact site timings**

```css
:root {
  --peiq-ease: ease-out;
  --peiq-dur-fast: 80ms;    /* site --transition-speed-fast */
  --peiq-dur: 150ms;        /* site --transition-speed */
  --peiq-dur-slow: 250ms;   /* site --transition-speed-slow */
}
```

### Entrance and reveal

The site uses `in-viewport-fade fade-up`:

```css
.peiq-reveal {
  opacity: 0;
  transform: translateY(60px);
  transition: opacity 1s, transform 0.5s;
}
.peiq-reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}
```

Use it only on the empty-state sections and Guide blocks. Never on the working panels,
the canvas, or the palette list. The app shell may fade in once:

```css
@keyframes peiq-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.peiq-shell { animation: peiq-fade-in 250ms ease-out both; }
```

```js
const io = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('is-visible');
    io.unobserve(entry.target);
  }
}, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });

document.querySelectorAll('[data-reveal]').forEach((el) => {
  el.classList.add('peiq-reveal');
  io.observe(el);
});
```

### Hover and focus

- Buttons: background 150 ms; active `scale(0.95)`; focus-visible 4 px blue.
- Cards: shadow step + 2 px lift in 150 ms.
- Links: color 150 ms; underline offset 3 px.
- Swatches: scale 1.06 hover, 0.98 active; selected ring.
- Tabs: color/background 150 ms; selected solid blue.
- Drawer: transform 250 ms; no backdrop blur.
- Inputs: border/background 150 ms; focus ring via box-shadow.

### Processing state

- Fixed 2 px progress track with `transform: scaleX()`; no full-screen spinner.
- Keep the last result visible; overlay a subtle scrim and a status line.
- Throttle progress updates to ~10 Hz; cancel stays reachable.

### Reduced motion

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  .peiq-reveal { opacity: 1; transform: none; }
}
```

### Performance rules

- Animate only `transform` and `opacity`; color/border transitions are cheap but ≤ 250 ms.
- No `filter: blur()` on moving elements; no large `backdrop-filter` areas.
- No video backgrounds, parallax, pinning, or scroll-jacking in the tool.
- `pointermove` listeners, if ever added, must be rAF-throttled.

---

## 8. Do's and Don'ts

### Do

- Use **blue** for interaction, **orange** only for the brand mark and one editorial
  highlight.
- Use Inter; fall back to the exact system stack if the self-hosted file is unavailable.
- Use the site’s charcoal stack: `#1c1e22` shell, `#25282d` body, `#30353b` boxes.
- Use 6 px radii for controls, 12 px for cards/boxes.
- Use 4/8/16/24/48/96 spacing; 24 px card padding.
- Use weight 300 section headings with weight 800 `<strong>` words.
- Use `text-wrap: balance` on headings and `pretty` on paragraphs.
- Keep the tool above the fold; editorial scale belongs to the empty state and Guide.
- Use tabular numbers for metrics and mono for hex/index values.
- Expose palette order as data: source, hue, or lightness, both directions; the strip
  export must follow the selected order.
- Ship both themes with complete token sets; verify parity before release.
- Keep the loaded desktop layout three-column: export, stage, settings rail; on mobile
  stack toolbar, export, canvas, palette, settings.
- On desktop, keep the page itself fixed between header and footer; only the settings
  rail and a long palette strip may scroll.
- Put export actions in their own left column, not inside the settings rail or under the
  canvas; the palette starts where the canvas starts, to the right of export.
- Keep the header to brand + language toggle + theme toggle + Help; settings and export
  live below it.
- Switch themes instantly; do not cross-fade colors between themes.
- Respect `prefers-reduced-motion`; keep every interaction keyboard-operable.

### Don't

- Copy Blender’s logo, wordmark, artwork, screenshots, CSS, or theme files.
- Use external images, videos, icon packs, Google Fonts, or any CDN asset.
- Turn the whole UI orange; orange is the brand mark, not the interaction color.
- Use white text on the bright blue gradient; use `--peiq-text-on-accent`.
- Use the release page’s per-feature pastel colors (pink/purple/green) in the tool.
- Put a marketing hero above the tool or push the canvas below the fold.
- Use glassmorphism, gradient text, neon glows, text shadows, or heavy shadows.
- Use scroll-jacking, parallax, pinned sections, GSAP/Lenis, or a custom cursor.
- Animate `width`, `height`, `top`, or `left`; animate transforms instead.
- Use `filter: blur()` on moving elements or large `backdrop-filter` surfaces.
- Use emoji as UI icons.
- Hard-code hex values in components or JS; use CSS variables.
- Add a border to every card; the site uses surface steps and shadow.
- Use color alone to communicate state; pair it with text or an icon.
- Mix tokens from the two themes (dark surface + light text, or the reverse).
- Add mode tabs, download buttons, nav links, or account controls to the header.
- Use per-theme component overrides; theme changes go through tokens only.
- Animate a color cross-fade when switching themes; switch instantly.

---

## 9. Responsive Behavior

**Breakpoints (site values)**

| Name | Width | App behavior |
|---|---|---|
| Desktop | ≥ 1220 px | 3 columns: export `clamp(180px, 14vw, 220px)` / stage `1fr` / rail **360 px**; full header name |
| Tablet | 980–1219 px | 3 columns: export **180 px** / stage `1fr` / rail **340 px** |
| Mobile | < 980 px | Stacked: export, toolbar, canvas, palette, settings |
| Small | < 600 px | Single column; 44 px targets; `PEIQ` header mark |

The site also uses 900/1680 px breakpoints; PEIQ keeps 900 px for type-scale changes and
1680 px as a wide-container cap.

**Touch targets:** minimum **44 × 44 px** on mobile; 32–36 px on desktop for dense controls.

**Collapsing strategy**

- Header: the PEIQ mark only; the full public name lives in the document title and
  metadata. Language toggle, theme toggle, and Help stay visible.
- No mode tabs in the header. The Extract/Map switch lives inside the Palette rail section.
- The rail is a stack of collapsible sections; below 980 px the order is toolbar, export,
  canvas, palette, settings
  the stage. No separate tab bar is needed.
- The palette strip sits under the canvas and wraps; it scrolls rather than widening the
  stage.
- Status metrics wrap into label/value pairs
  below 640 px.
- Help drawer: full-width sheet below 980 px; close button in the drawer header.
- Canvas: sits directly under the toolbar on mobile; use `55svh` rather than `dvh` so
  the address bar does not resize the canvas while the page scrolls.
- Theme switching changes colors only; it must not change layout or trigger reflow.

```css
@media (max-width: 1219px) {
  .peiq-workspace { grid-template-columns: 180px minmax(0, 1fr) 340px; }
}
@media (max-width: 979px) {
  :root { --peiq-header-height: 48px; }
  .peiq-workspace { grid-template-columns: 1fr; }
  .peiq-rail { position: static; max-height: none; overflow: visible; }
  .peiq-drawer { width: 100%; }
  .peiq-reading { max-width: none; }
}
@media (max-width: 599px) {
  .peiq-shell { padding-inline: 16px; }
  .peiq-btn { min-height: 44px; }
  .peiq-input,
  .peiq-select { min-height: 44px; }
  .peiq-swatch { width: 44px; height: 44px; }
  .peiq-tab { min-height: 44px; }
  .peiq-footer { padding-block: 8px; }
}

/* No horizontal overflow, ever. */
img, canvas, video { max-width: 100%; }
```

**Accessibility**

- Every interactive element has hover and `focus-visible` states.
- Focus rings are visible in both themes; they use `--peiq-focus`.
- Contrast: body ≥ 4.5:1; large text/components ≥ 3:1. `--peiq-text-tertiary` is for
  metadata only.
- Never remove native focus without a visible replacement.
- Touch targets ≥ 44 px on mobile.
- `prefers-reduced-motion` is a complete fallback.
- The theme toggle has a dynamic `aria-label` naming the current mode and the next action;
  changes are announced via a polite live region.
- The language toggle names the current mode, effective language, and next action; changes
  are announced and update `<html lang>`.
- The Help drawer is a labelled dialog; focus moves in on open and returns on close;
  `Esc` closes it.
- The saved-session confirmation is a native modal `<dialog>`: Cancel is focused first,
  `Esc` cancels, focus returns to the footer trigger, and the destructive action is never
  the default.

---

## Appendix A — Reference audit and exact-token mapping

**Source.** The saved `5.3 — Blender` page and its `style.css` (`bthree` theme) were
inspected locally. The following values were extracted, not guessed:

| Site token / rule | Value | PEIQ use |
|---|---|---|
| `--color-bg` | `#1c1e22` | `--peiq-bg` |
| `--color-bg-secondary` | `#25282d` | `--peiq-bg-secondary` |
| `--color-bg-tertiary` | `#202327` | `--peiq-bg-tertiary` |
| `--color-bg-primary` | `#30353b` | `--peiq-surface` |
| `--color-text` | `#c7cbd1` | `--peiq-text` |
| `--color-text-primary` | `#f9fafa` | `--peiq-text-strong` |
| `--color-text-secondary` | `#89939f` | `--peiq-text-secondary` (`#a3adb9`, AA-adjusted) |
| `--color-text-tertiary` | `#6e7987` | `--peiq-text-tertiary` (`#89939f`, AA-adjusted) |
| `--border-color` | `rgba(199,203,209,.15)` | `--peiq-border` |
| `--color-accent-h` | `204` | blue interaction accent |
| `--color-accent-s/l` | `100% / 50%` | `hsl(204 100% 50%)` |
| `--btn-color` | `#bec6d0` | `--peiq-btn-color` |
| `--btn-color-bg` | `#40474f` | `--peiq-btn-bg` |
| `--btn-color-bg-hover` | `#454c54` | `--peiq-btn-bg-hover` |
| `--btn-accent-bg-img` | `linear-gradient(350deg,#6183ff,#47aaf5)` | primary button |
| `--btn-accent-bg-img-hover` | `linear-gradient(350deg,#708fff,#5ab3f6)` | primary hover |
| `--btn-accent-box-shadow` | 3-layer blue shadow | softened 2-layer blue shadow |

| `--input-color-bg` | `#25282d` | `--peiq-input-bg` |
| `--input-color-bg-hover` | `#202327` | `--peiq-input-bg-hover` |
| `--code-color` | `#d6b6d8` | `--peiq-code` |
| `--code-color-bg` | `rgba(208,38,217,.08)` | `--peiq-code-bg` |
| `--spacer` | `1.6rem` (16 px at 10 px root) | 16 px space scale |
| `--border-radius` | `.6rem` (6 px) | `--peiq-radius` |
| `--border-radius-lg` | `1.2rem` (12 px) | `--peiq-radius-lg` |
| `--transition-speed` | `150ms` | `--peiq-dur` |
| `--transition-speed-fast` | `80ms` | `--peiq-dur-fast` |
| `--transition-speed-slow` | `250ms` | `--peiq-dur-slow` |
| `--font-family-body` | `"Inter", ...` | `--peiq-font-ui` |
| `--fs-base` | 1.4/1.6/1.8rem at 900/1220 | 14/16/18 px equivalent |
| `--fs-hero-title` | 3.6/5.5/7.2rem; release override 5.2rem | empty-state clamp 36–52 px |
| `--fs-h1` | 2.8/3.2rem | 28/32 px |
| `--fs-h2` | 2.4/2.8rem | 24/28 px |
| `--fs-h4` | 1.8/2.1rem | 18/21 px |
| `--fw-light/bold/title` | 300/600/800 | same |
| `.box` | 24 px padding, 12 px radius, surface | cards |
| `.btn` | 4 px 16 px, 6 px radius, 500 | buttons |
| `.in-viewport-fade` | opacity 1s, transform .5s, translateY 60px | editorial reveal |
| `.hero` | min 480 px, max 560 px, white text | empty-state hero only |
| `.hero-subtitle` | `--fs-lg`, max 62rem | hero subtitle |
| `theme-color` | `#ed8f31` | `--peiq-brand` |

**Intentional deviations**

| Area | Site | PEIQ | Why |
|---|---|---|---|
| Theme | Light-first + dark override | Two complete themes, auto + 3-state toggle | User requirement; no mixed tokens |
| Header | Nav + secondary nav | Brand + language/theme toggles + Help only | Cleaner tool header |
| Accent use | Blue UI + orange brand | Same | Exact brand logic |
| Button text | White on blue gradient | Dark text on blue gradient | WCAG AA; site is ≈ 2.9:1 |
| Root font size | `62.5%` (10 px) | 16 px with equivalent rem | Avoid the 62.5% accessibility hack |
| Content body | 18 px at wide screens | 14 px controls; 16/18 px editorial | Tool density |
| Feature colors | Pink/purple/green per section | Blue + orange only | Tool coherence |
| Motion | Reveal + parallax + video | L1 + editorial reveal only | Performance and focus |
| Artwork | 3D renders, screenshots, video | Live canvas, palette mosaic, SVG | No brand assets; offline |
| Cards | Surface + shadow, no border | Same | Exact |
| Fonts | Inter variable | Self-hosted Inter + OFL | Offline-first, zero CDN |
| Secondary/tertiary text | `#89939f` / `#6e7987` | `#a3adb9` / `#89939f` dark; darkened light values | WCAG AA for 12 px labels and hints |
| Light button/link text | `#677a8e` / accent blue | `#4f6275` / `#0066cc` | WCAG AA on light surfaces |
| Primary shadow | 3-layer blue glow | softened 2-layer | Avoids a halo on stacked rail buttons |

**Theme parity**

- `html[data-theme="dark|light"]` is the only switch. Every theme-sensitive token is
  defined in both `:root` (dark) and `[data-theme="light"]`; components never inherit a
  surface/text color from the other theme.
- Required token list (asserted by `test/theme.test.js`):
  `--peiq-bg`, `--peiq-bg-secondary`, `--peiq-bg-tertiary`, `--peiq-surface`,
  `--peiq-surface-hover`, `--peiq-text`, `--peiq-text-strong`,
  `--peiq-text-secondary`, `--peiq-text-tertiary`, `--peiq-link`,
  `--peiq-link-hover`, `--peiq-border`,
  `--peiq-border-strong`, `--peiq-btn-color`, `--peiq-btn-bg`,
  `--peiq-btn-bg-hover`, `--peiq-input-bg`, `--peiq-input-bg-hover`,
  `--peiq-input-border`, `--peiq-code`, `--peiq-code-bg`,
  `--peiq-success`, `--peiq-success-bg`, `--peiq-success-text`,
  `--peiq-warning`, `--peiq-warning-bg`, `--peiq-warning-text`,
  `--peiq-danger`, `--peiq-danger-bg`, `--peiq-danger-text`,
  `--peiq-info`, `--peiq-info-bg`, `--peiq-info-text`,
  `--peiq-shadow-card`, `--peiq-shadow-card-lg`, `--peiq-shadow-popover`,
  `--peiq-shadow-drawer`, `--peiq-overlay`, `--peiq-brand-soft`, `--peiq-brand-text`,
  `--peiq-brand-ink`,
  `--peiq-checker-a`, `--peiq-checker-b`, `--peiq-text-on-accent`.
- Shared tokens (identical in both themes): accent, accent-hover/pressed/bg, brand,
  primary button gradient/shadow, focus, radii, spacing, type, and the color picker's
  `--peiq-picker-ink`, `--peiq-picker-paper`, `--peiq-picker-hue-ramp`. They are declared
  once in `:root` and intentionally not overridden.
- `js/theme-init.js`: a classic `<head>` script (no module, no inline code) that reads
  `peiq.theme`, resolves `auto` via `matchMedia`, and writes `data-theme` before paint.
- The 3-state toggle persists `peiq.theme`, updates `meta[name="theme-color"]`
  (`#1c1e22` dark / `#f5f5f5` light), and listens to system changes only in `auto`.
- Theme switching is instant: add `peiq-theme-switching`, set the theme, remove it in
  `requestAnimationFrame`. No cross-fade, no half-light frame, no layout shift.

**Why this is exact enough:** the color stack, accent hue, brand orange, type scale,
weights, spacing, radii, shadows, button gradient, transition speeds, and editorial reveal
all come from the site’s CSS. What changes is the *application*: the tool stays dense,
dark/light-capable, and fast instead of becoming a long-form marketing page.
