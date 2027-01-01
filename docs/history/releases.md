# PEIQ — release checklists

Per-release verification records. The checklist to follow for a new release is in `docs/agent/release.md`.

Moved verbatim from the single-file [implementation plan](../../IMPLEMENTATION_PLAN.md);
section numbers below are its original ones.

---

## 17. Release checklist (v1.0.0)

- [x] Zero `dependencies`/`devDependencies`; `npm ls` empty.
- [x] No build step; page works from a plain static server.
- [x] `node --test` green on Node 22 (91 tests).
- [x] Core tests cover every algorithm, format, and contract.
- [x] Manual browser matrix §10.6 completed in Chrome 157 and Edge 157. Firefox and Safari
      were not available in this environment (documented limitation).
- [x] DevTools shows zero network requests after load.
- [x] Strip round-trip and indexed round-trip validated on the release corpus.
- [x] Palette `.hex`, `.gpl`, and `.json` exports round-trip.
- [x] Imported indexed PNG and strips decode in an independent GDI+ decoder; palette,
      strip order, and every indexed pixel match. Aseprite and Godot were unavailable in
      this environment (documented limitation).
- [x] Mobile 360 px and keyboard-only pass.
- [x] Both themes: auto follows OS, toggle cycles, persists, no FOUC; `theme.test.js` parity green.
- [x] Header shows only brand + language/theme toggles + Help; no extra buttons.
- [x] Export progress appears and concurrent export clicks are ignored.
- [x] README complete; screenshots current.
- [x] `APP_VERSION` and `package.json` = `1.0.0`.
- [x] `LICENSE` = GPL-3.0; README states it.
- [x] Pages workflow verified; the live 0.4.0 deployment was smoke-tested at the project
      URL. The 1.0.0 deployment starts when this release commit is pushed.
- [x] Annotated tag `v1.0.0` on the version-bump commit.

### v1.4.0

- [x] `npm test` 156 passing.
- [x] Browser pass at 1280 px and 360 px: preview stability, palette edits, pick and
      markers, all four exports, session restore and clear, keyboard.
- [x] URL `v=1`, session record v2 with optional markers, palette JSON v1, export
      filenames, and `ALGORITHM_VERSION` stay compatible; 1.3.1 URLs and sessions load.
- [x] `APP_VERSION` and `package.json` = `1.4.0`.
- [x] Annotated tag `v1.4.0` on the version-bump commit.

### v1.5.0

- [x] `npm test` 166 passing.
- [x] Browser pass at 1280 px and 360 px: Help header, settings rail and canvas centering,
      Map defaults and mapping copy, imported session restore, palette editor icons, both
      themes, keyboard.
- [x] URL `v=1`, session record v2, palette JSON v1, export filenames, and
      `ALGORITHM_VERSION` stay compatible; 1.4.0 URLs and sessions load.
- [x] `APP_VERSION` and `package.json` = `1.5.0`.
- [x] Annotated tag `v1.5.0` on the version-bump commit.

### v1.6.0

- [x] `npm test` 199 passing.
- [x] Browser pass at 1280 px and 360 px: hue and hue-perceptual sorts with undo and redo,
      the full-screen palette preview, the full-resolution original, the automatic
      transparent index and its warning, the error map with numbered markers, both themes,
      keyboard.
- [x] URL `v=1`, session record v2, palette JSON v1, and export filenames stay compatible;
      existing hue URLs load with the new order. `ALGORITHM_VERSION` is 4.
- [x] `APP_VERSION` and `package.json` = `1.6.0`.
- [x] Annotated tag `v1.6.0` on the version-bump commit.

### v1.7.0

**Changelog**

- PNG exports are compressed losslessly with the browser's DEFLATE stream, with the
  stored-block stream as the fallback; a tiny file never grows, and every export is still
  decoded and compared before Save.
- Palette swatches can be dragged in Edit mode, with an insertion bar, one undo step, and
  `Esc` cancellation. Arrows remain the keyboard, touch, and screen-reader path.
- Full screen and Hide canvas join the stage toolbar; `Esc` restores the frame, focus
  returns to the opener, and neither state is persisted.
- Loading a new image asks before replacing the current one. Adding, applying, or dragging
  a duplicate color selects the existing swatch, scrolls it into view, and pulses it.
- Canvas zoom reaches 6400%, so a 32x32 sprite can be worked at 2048 px.
- The validated export block stays mounted through a job, the progress bar sits on the
  panel edge, and each new Save link pulses once instead of making the panel jump.
- The palette preview gains layouts, captions, an auto-fitting grid, a phone Settings
  tray, and an in-page color picker.
- `npm test` now runs a zero-dependency headless browser smoke suite for canvas, worker,
  themes, focus, stage states, layout overflow, and compressed export.
- Smaller fixes: the header uses the PEIQ mark, the favicon and sitemap are current,
  letter shortcuts work on non-Latin layouts, the Help shortcut is reachable, and the
  360 px stage toolbar wraps instead of scrolling sideways.

- [x] `npm test` 240 passing plus 16 browser checks at 1280x900 and 360x800.
- [x] Manual visual checks during the cycle: palette drag, both stage states, 64x zoom,
      replace dialog, duplicate reveal, steady export panel, compressed export, both
      themes, keyboard. Chrome and Edge paths are covered by the smoke suite; Firefox,
      Safari, and touch gestures remain manual (L-8).
- [x] URL `v=1`, session record v2, palette JSON v1, export filenames, and
      `ALGORITHM_VERSION` 4 stay compatible; 1.6.0 URLs and sessions load.
- [x] `APP_VERSION` and `package.json` = `1.7.0`.
- [x] Annotated tag `v1.7.0` on the version-bump commit.

### v1.7.1

**Changelog**

- Hiding the canvas now moves the palette card up to the export panel's top edge and
  removes the canvas row instead of leaving an empty gap between them.
- The hidden-canvas palette strip grows into the freed height instead of keeping its
  fixed 196 px scroll box, so a large palette no longer scrolls while space remains.
- The palette editor gains a copy button beside the HEX field; it copies the field value
  without selecting it first and confirms with the usual toast.
- Preview captions are buttons: clicking HEX copies the hex, clicking RGB copies the
  space-separated triple, and keyboard and screen-reader users get the same action.
- The headless smoke suite gains two checks for the editor copy button, preview caption
  copy, hidden-canvas strip height, and the aligned palette and export top edge.

- [x] `npm test` 240 passing plus 18 browser checks at 1280x900 and 360x800.
- [x] Manual visual checks: hidden canvas at 1280 px, the editor copy button at 360 px,
      preview captions in dark theme, and refreshed README captures. Chrome and Edge paths
      are covered by the smoke suite; Firefox, Safari, and touch gestures remain manual (L-8).
- [x] URL `v=1`, session record v2, palette JSON v1, export filenames, and
      `ALGORITHM_VERSION` 4 stay compatible; 1.7.0 URLs and sessions load.
- [x] `APP_VERSION` and `package.json` = `1.7.1`.
- [x] Annotated tag `v1.7.1` on the version-bump commit.

### v1.7.2

**Changelog**

- sRGB dithering no longer flattens shadows and highlights: the error clamp now spans
  the full sRGB channel range, so a black/white palette keeps the gray ramp instead of
  emitting 0% white at 64 and 100% at 192.
- Ordered and blue-noise dithering use Euclidean distances for the two-candidate
  probability, so flat tones no longer lean toward the nearest palette endpoint.
- 0% dithering now matches None exactly, including the exact map for small unique-color
  images; selecting a method at 0% no longer changes a few pixels.
- Octree folds exact RGB duplicates as a contract safety net.
- Help states that Popularity and Octree always use sRGB, that Oklab dithering preserves
  perceptual lightness rather than linear-light brightness, and that per-pixel ΔE00 rises
  by design when dithering is on.
- `ALGORITHM_VERSION` becomes 5.

- [x] `npm test` 244 passing plus 18 browser checks at 1280x900 and 360x800.
- [x] Manual browser check at 1280 px and 360 px, English and Russian: the three new Help
      texts, the space and dither tooltips, and no horizontal overflow. Chrome and Edge
      paths are covered by the smoke suite; Firefox, Safari, and touch gestures remain
      manual (L-8).
- [x] Refreshed `assets/screenshots/workspace-dark.png`, `assets/screenshots/map-dither-dark.png`,
      and `assets/og-image.png`; `assets/PROVENANCE.md` updated.
- [x] URL `v=1`, session record v2, palette JSON v1, and export filenames stay compatible;
      1.7.1 URLs and sessions load. `ALGORITHM_VERSION` is 5 because dither output changed.
- [x] `APP_VERSION` and `package.json` = `1.7.2`.
- [x] Annotated tag `v1.7.2` on the version-bump commit.

### v1.8.0

**Changelog**

- Five hardware palette packs join the built-in select: NES (54), CGA (16), Apple II (16),
  MSX (16), and Teletext (8). NES folds the repeated black and white outputs of the 2C02G
  reference palette; CGA carries its own name over the same 16 RGBI values as EGA.
- Palette files gain JASC `.pal` and Adobe `.ase` export. Both parse back and compare RGB
  before Save; `.ase` is binary and saves without the text-only Copy button.
- The palette format select lists `.hex`, `.gpl`, `.pal`, `.ase`, and `.json`, and the
  page description names the formats.
- Appendix C now holds all ten built-in palettes, and `test/palettes.test.js` compares the
  data to it in order.
- The browser smoke suite gains a PAL/ASE export check.

- [x] `npm test` 251 passing plus 19 browser checks at 1280x900 and 360x800.
- [x] Manual browser pass at 1280 px and 360 px, English and Russian: all five new packs
      report their documented counts, PAL and ASE downloads validate, ASE has no Copy
      button, both themes cycle, and there is no horizontal overflow. Chrome and Edge paths
      are covered by the smoke suite; Firefox, Safari, and touch gestures remain manual (L-8).
- [x] README screenshots and `assets/og-image.png` stay current: the visible closed
      controls still show PICO-8 and `.hex`, and no capture differs; `assets/PROVENANCE.md`
      needs no change.
- [x] URL `v=1`, session record v2, palette JSON v1, and the existing export filenames stay
      compatible; 1.7.2 URLs and sessions load. `ALGORITHM_VERSION` stays 5 because no
      color decision changed.
- [x] `APP_VERSION` and `package.json` = `1.8.0`.
- [x] Annotated tag `v1.8.0` on the version-bump commit.

### v1.9.0

**Changelog**

- **Resize output** joins Extract: edit width or height, the other side follows the source
  aspect ratio, and the result never upscales or crops. Area is the default kernel;
  Nearest keeps exact pixels for pixel art.
- The palette comes from the output size by default, or from the original image; the
  source option locks while palette colors are edited. Both canvas halves, picking, and QA
  use the resized image.
- Export re-decodes the original at full resolution, applies the same resize, validates the
  target pixels, and warns with the source and target sizes.
- The URL and session persist one edited side, its value, the kernel, and the palette
  source.
- README screenshots are refreshed from the current UI; the social preview stays unchanged.

- [x] `npm test` 266 passing plus 20 browser checks at 1280x900 and 360x800.
- [x] Manual browser pass at 1280 px and 360 px, English and Russian: resize on and off,
      the derived side, Area and Nearest, the original palette source, palette-edit lock,
      undo, session restore, both themes, and no horizontal overflow. Chrome and Edge paths
      are covered by the smoke suite; Firefox, Safari, and touch gestures remain manual (L-8).
- [x] Refreshed `assets/screenshots/workspace-dark.png` and
      `assets/screenshots/map-dither-dark.png`; `assets/og-image.png` stays as it was.
- [x] URL `v=1` gains `rz`/`rs`/`rv`/`rk`/`rp` with defaults omitted; session record v2
      keeps the same flat settings; palette JSON v1 and export filenames stay compatible,
      and 1.8.0 URLs and sessions load. `ALGORITHM_VERSION` stays 5 because no
      color-assignment rule changed.
- [x] `APP_VERSION` and `package.json` = `1.9.0`.
- [x] Annotated tag `v1.9.0` on the version-bump commit.

### v1.9.1

**Changelog**

- Changing **Resize output** or its width, height, kernel, or palette source keeps the
  current zoom and pan. The scale is remapped to the new working resolution, so the same
  image region stays on screen at the same size; a fitted view stays fitted, and loading
  another image still fits from scratch.

- [x] `npm test` 275 passing plus 20 browser checks at 1280x900 and 360x800.
- [x] Manual browser pass at 1440 px and 360 px, English and Russian: fit and zoomed views,
      resize on, width edits, resize off, the derived side, and no horizontal overflow.
      Chrome and Edge paths are covered by the smoke suite; Firefox, Safari, and touch
      gestures remain manual (L-8).
- [x] README screenshots and `assets/og-image.png` stay current: the visible layout is
      unchanged and the captures show the same fit view, so no capture differs.
- [x] URL `v=1`, session record v2, palette JSON v1, and the export filenames stay
      compatible. `ALGORITHM_VERSION` stays 5 because no color-assignment rule changed.
- [x] `APP_VERSION` and `package.json` = `1.9.1`.
- [x] Annotated tag `v1.9.1` on the version-bump commit.

### v1.10.0

**Changelog**

- Target palette now separates **Built-in** palettes from **My palettes** in this browser.
- **Load palette file…** saves the imported palette to the local library (deduplicated by
  color set) and loads it into Map; storage limits or name collisions keep it as a
  session-only Imported option with a visible warning.
- **Save palette** in the palette bar stores the current colors, including edits made in
  Extract, under a chosen name. An edited saved palette offers **Update “Name”** or
  **Save as new**; identical colors reuse the existing record.
- **Manage palettes…** lists saved palettes with swatches, removes one, or clears all
  after confirmation. Removing the selected saved palette keeps its colors as an
  ephemeral Restored option.
- Saved palettes live in `localStorage` under `peiq.palettes`, stay local (never in the
  URL), and survive **Forget saved session**; they hold colors and a name only, not
  locks, picked markers, undo history, or settings.

- [x] `npm test` 286 passing plus 24 browser checks at 1280x900 and 360x800.
- [x] Manual browser pass at 1280 px and 360 px, English and Russian: save from Extract,
      import auto-save, saved option restore after reload, update/save as new, remove
      selected, clear all, Forget session keeps saved palettes, both themes, keyboard
      focus, and no horizontal overflow.
- [x] Refreshed `assets/screenshots/workspace-dark.png` and
      `assets/screenshots/map-dither-dark.png`; `assets/og-image.png` stays as it was.
- [x] URL `v=1`, session record v2, palette JSON v1, and export filenames stay
      compatible; saved palette contents never enter the hash. `ALGORITHM_VERSION` stays 5
      because no color-assignment rule changed.
- [x] `APP_VERSION` and `package.json` = `1.10.0`.
- [x] Annotated tag `v1.10.0` on the version-bump commit.

### v1.10.1

**Changelog**

- **Target palette** is now a button showing the current palette's swatches, name, and
  count; it opens a palette picker with two tabs, **Built-in** and **My palettes**, instead
  of a single dropdown. Each row previews up to 32 colors, choosing a row applies it and
  closes the picker, and saved rows still remove and clear behind confirmation.
- **Reset settings** in the footer restores every setting to its default with a
  confirmation dialog: Extract, Wu, 16 colors, Oklab, PICO-8, no dither, alpha 128,
  transparent index None, Source order, and resize off. The image and saved palettes stay;
  palette edits, locks, picked markers, and undo history are cleared and the palette is
  re-extracted.
- Remaining select controls keep native `<select>` behavior for touch, keyboard, and
  screen readers; the closed control now uses a shared themed chevron and consistent
  padding instead of the browser-drawn arrow. The open list remains native.
- Number inputs (colors, resize width/height) hide native spin buttons and gain room so
  three-digit values stay readable.

- [x] `npm test` 286 passing plus 28 browser checks at 1280x900 and 360x800.
- [x] Manual browser pass at 1280 px and 360 px, English and Russian: palette picker
      two-tab layout, full-width swatches, selection, tab keyboard support, full reset
      with Cancel and confirm, image and saved palettes preserved, both themes, keyboard
      focus on Cancel, native select layout in rail/export/palette/preview contexts, and
      no horizontal overflow.
- [x] Refreshed `assets/screenshots/workspace-dark.png` and
      `assets/screenshots/map-dither-dark.png`; `assets/og-image.png` stays as it was.
- [x] URL `v=1`, session record v2, palette JSON v1, and export filenames stay
      compatible. `ALGORITHM_VERSION` stays 5 because no color-assignment rule changed.
- [x] `APP_VERSION` and `package.json` = `1.10.1`.
- [x] Annotated tag `v1.10.1` on the version-bump commit.

### v1.10.2

**Changelog**

- Completed the code-audit fixes across imports, palette handling, PNG contracts, worker
  cancellation, session restore, dialogs, themes, localization, and the browser tooling.
- Import now accepts `.ase` palettes and rejects malformed palette lines and non-integer
  channels with line-aware errors; JSON alpha round-trips and indexed PNG tRNS stays binary.
- Previews, exports, QA, resize, and PNG row loops yield and re-check cancellation every 64
  rows; worker errors carry structured codes and localized messages instead of relying on
  English string matching.
- The canvas marks a running preview with an overlay and `aria-busy`, and session clearing
  and restore failures keep the loaded image exportable.

- [x] `npm test` 322 passing plus 37 browser checks at 1280x900 and 360x800.
- [x] Headless browser smoke pass covers canvas, worker result, themes, saved palettes,
  picker, reset, active-mode edits, transparent-index sorting, clipboard, exports, resize,
  session recovery, stage layout, keyboard focus, and overflow at 1280 px and 360 px.
- [x] README screenshots and `assets/og-image.png` stay current: the captured workspace and
  map scenes have no layout change, and the processing overlay is only visible while a
  preview is in flight.
- [x] URL `v=1`, session record v2, palette JSON v1, and export filenames stay compatible.
  `ALGORITHM_VERSION` stays 5 because no color-assignment rule changed.
- [x] `APP_VERSION` and `package.json` = `1.10.2`.
- [x] Annotated tag `v1.10.2` on the version-bump commit.

### v1.10.3

**Changelog**

- Exact duplicate colors in imported palettes now fold into the first occurrence in every
  format, keeping the first name and source order; aliases are no longer stored.
- Cooperative cancellation checkpoints now cover the mapper LUT, histogram, all five
  extractors, refinement, index-to-RGBA conversion, PNG inflate/decode, validation loops,
  transparency scans, and main-thread resize in addition to the earlier mapping, dithering,
  resize, quality, and PNG encode paths.
- Screenshot scene scripts wait on locale, theme, preview, palette, and selection state
  instead of fixed sleeps.

- [x] `npm test` 328 passing plus 37 browser checks at 1280x900 and 360x800.
- [x] Headless browser smoke pass covers canvas, worker result, themes, saved palettes,
  picker, reset, active-mode edits, transparent-index sorting, clipboard, exports, resize,
  session recovery, stage layout, keyboard focus, and overflow at 1280 px and 360 px.
- [x] README screenshots and `assets/og-image.png` stay current: the captured workspace and
  map scenes have no layout change.
- [x] URL `v=1`, session record v2, palette JSON v1, and export filenames stay compatible.
  `ALGORITHM_VERSION` stays 5 because no color-assignment rule changed.
- [x] `APP_VERSION` and `package.json` = `1.10.3`.
- [x] Annotated tag `v1.10.3` on the version-bump commit.
