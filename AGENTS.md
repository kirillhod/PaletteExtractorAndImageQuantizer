# AGENTS.md

Operating instructions for coding agents working on
**PaletteExtractorAndImageQuantizer** (short mark **PEIQ**).

## 1. Project

A zero-dependency, local-first **palette compiler** in the browser: extract palettes, map
images to fixed palettes, dither, and export validated indexed PNGs, palette strips,
reduced PNGs, and `.hex`/`.gpl`/`.json` palette files. Nothing is uploaded. Static GitHub
Pages; no backend, no accounts, no build step.

**Status:** `1.10.1`; M6 and the 1.7–1.10 increments are complete, including the palette
editor, QA metrics, output resize, saved palette library, and palette picker. Presets,
manifests, extra export formats, batch, and CLI remain post-1.0.

**Agreed identifiers** (do not rename without approval):

| Item | Value |
|---|---|
| Display name | `PaletteExtractorAndImageQuantizer` (repository name) |
| Short mark | `PEIQ` |
| Package name | `palette-extractor-and-image-quantizer` |
| CSS class prefix | `peiq-` |
| JSON format namespace | `peiq/*` |
| Storage keys | `peiq.*` |
| Worker entry | `js/workers/pipeline.worker.js` |
| Version constants | `js/core/version.js` → `APP_VERSION`, `ALGORITHM_VERSION` |
| Spec | [`docs/spec/`](docs/spec/), [`docs/history/`](docs/history/); live status [`docs/agent/status.md`](docs/agent/status.md); [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) is archived |

## 2. Source of truth

The normative specification lives in `docs/spec/`, split by topic. The append-only record
lives in `docs/history/`, and the live status with the test count and the next task lives
in [`docs/agent/status.md`](docs/agent/status.md). The single-file
[`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) is archived and is not updated.

Normative keywords (**MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT**, **MAY**) use
RFC 2119 semantics.

- `docs/spec/product.md` — scope, constraints, palettes, backlog.
- `docs/spec/architecture.md` — layers, data model, performance, errors, file map.
- `docs/spec/algorithms.md` — color, extraction, mapping, dithering, indexing, QA,
  determinism.
- `docs/spec/ui.md` — layout, controls, canvas, motion, accessibility, URL, session, i18n,
  Help.
- `docs/spec/contracts.md` — tests and export contracts.
- `docs/spec/appendix.md` — reference tables.
- `docs/history/` — decision log, closed milestones, release records; a record, not a plan.
- `docs/agent/status.md` — current state, test count, and the next task.

[`DESIGN.md`](DESIGN.md) is authoritative for colors, typography, component styles,
layout values, motion, and responsive rules.

- Section numbers never renumber, so `node tools/spec.mjs plan 6.5` finds a section in
  whichever spec file holds it and old references stay valid.
- Read `product.md` and `architecture.md` before code, `algorithms.md` for color/mapping/
  dithering/PNG/QA work, `ui.md` for UI behavior, and `contracts.md` for tests and output
  contracts. `docs/history/` is a record, not a plan.
- Read `DESIGN.md` before any UI work. If a visual value conflicts with the spec, DESIGN
  wins; if behavior conflicts, the spec wins.
- Do not silently diverge from a **MUST**. Update the spec file and the decision log first.
- Do not simplify a formula, constant, tie-break, or chunk layout without a test proving
  equivalence.
- [`RESEARCH_REPORT.md`](RESEARCH_REPORT.md) is frozen evidence, not a spec; do not edit it
  except for a sourced factual correction.
- This file is the process contract; the spec set is the product contract; DESIGN.md is the
  visual contract.

## 3. Layout

```text
/                    index.html, .nojekyll, package.json, LICENSE, README.md,
                     spec/history/design/research docs
/css/                tokens, base, layout, components, canvas, learn, responsive
/js/main.js          bootstrap, feature detection, worker wiring
/js/theme-init.js    classic head script: resolve theme before paint
/js/ui/              DOM, canvas, palette, export, help, tooltips, theme, status,
                     shortcuts
/js/content/         static references and guide data (no fetch, no DOM)
/js/workers/         pipeline.worker.js
/js/core/            DOM-free, Node-testable: color, quantize, dither, png, formats,
                     palettes, pipeline
/assets/             blue-noise-64.bin, Inter (OFL) + license, own artwork
/test/               node --test suites and fixture helpers
/tools/              dev-server.mjs, gen-blue-noise.mjs, cdp.mjs, browser-check.mjs
/docs/agent/         agent procedures: context map, browser check, release, status
/docs/spec/          normative spec by topic: product, architecture, algorithms, ui,
                     contracts, appendix
/docs/history/       append-only: decision log, closed milestones, release records
/.opencode/skills/   thin adapters that register docs/agent procedures as skills
/.github/workflows/  ci.yml, pages.yml
```

Import direction is one-way: `ui → worker → core`. `content` is static data rendered by
`ui`; it imports neither `core` nor `ui`. Full file map: `docs/spec/architecture.md` §14.

## 4. Environment

- **Node 22+** for tests and the dev server. No `npm install`; there are no dependencies.
- **Browser baseline:** Chrome/Edge 111+, Firefox 113+, Safari 16.4+. Required:
  ES modules, Web Workers, `createImageBitmap`, canvas 2D, `CompressionStream` /
  `DecompressionStream` (`deflate`), `crypto.subtle`.
- **Dev server:** `npm run dev` → `http://localhost:5173/` (ES modules do not load over
  `file://`). It binds to all interfaces and prints LAN URLs so a phone on the same
  network can open the tool; `node tools/dev-server.mjs 5173 --host=localhost` keeps it
  loopback-only. Allow Node.js on private networks in the OS firewall if prompted.
- **No build step.** The repository root is the site; GitHub Pages serves it directly.
  `.nojekyll` must exist.
- **Encoding:** UTF-8, LF (enforced by `.gitattributes`). No generated artifacts except
  the documented blue-noise mask.
- **Tests:** `npm test` runs `node --test` and then `tools/browser-check.mjs` in headless
  Chrome or Edge. `npm run test:unit` and `npm run test:browser` run the halves. Browser
  behavior beyond the smoke suite is checked manually; the pure PNG encoder/decoder is
  tested in Node.

## 5. Non-negotiable rules

1. **Zero dependencies, zero build.** `package.json` must not gain `dependencies` or
   `devDependencies`. No bundler, transpiler, CSS preprocessor, CDN, external/CDN font, or
   icon library. A self-hosted OFL font asset is allowed only when the spec declares it.
   Implement with platform APIs or add to the backlog.
2. **Local-only.** No `fetch`, XHR, WebSocket, beacon, analytics, or third-party script at
   runtime. Downloads use `Blob` + object URLs, revoked after use. Verify zero network
   requests in DevTools.
3. **Core is DOM-free and pure.** `js/core/**` must not touch `window`, `document`,
   `canvas`, `Image`, `navigator`, `localStorage`, or `fetch`; it must run under
   `node --test`. Side effects live in `ui`, `main.js`, or the worker.
4. **One color implementation.** All conversions, distances, and contrast go through
   `js/core/color.js`. Color-assignment decisions (extraction, mapping, dithering) use
   Oklab Euclidean; palette ordering and reporting use CIEDE2000. Nearest-color ties:
   **lowest palette index wins**.
5. **Determinism.** No `Math.random`; use `js/core/rng.js` (`splitmix64`, explicit seed).
   No wall-clock stopping. Every sort has a total-order tie-break. Canonical JSON sorts
   keys. `Date.now()` only in metadata excluded from hashes.
6. **Alpha policy.** Extraction weights by `alpha/255` and ignores fully transparent
   pixels. Mapping does not composite. Indexed PNG has **binary** transparency via
   `tRNS`; pixels below `alphaThreshold` become the declared index. If none is declared
   and transparency exists, indexed export reserves the lowest unused or least-used index
   and reports the choice. Semi-transparent pixels warn. RGBA export preserves alpha. A
   transparent index consumes one slot.
7. **PNG contract.** Indexed: color type 3, bit depth `K≤2→1`, `K≤4→2`, `K≤16→4`, else 8;
   chunks `IHDR`, `PLTE`, optional `tRNS`, `IDAT`, `IEND` only; filter 0; indices packed
   MSB-first; no ICC/gAMA/sRGB/pHYs/tEXt. Strip: exact `N×1` or `1×N`, 8-bit, no padding
   or profile. Every export is decoded and compared; a mismatch aborts the download.
8. **Never silently downscale or crop the final output.** Without an explicit resize, the
   original half of the canvas draws the full-resolution decode, the mapping preview keeps
   the full image up to a 4,194,304-pixel budget and scales anything larger by area to sit
   just under it, and the status line names the preview size whenever it differs from the
   source. **Resize output** is the explicit opt-in: one edited side derives the other from
   the source aspect ratio, never upscaling or cropping; extraction (unless the source
   palette is chosen), mapping, both canvas halves, picking, and QA use the target size;
   export re-decodes the original at full resolution, applies the same resize, validates
   the result, and warns. Reject > 16,777,216 pixels with a clear error. Reduced-size export
   (the RGBA PNG) requires its own explicit opt-in and warning.
9. **Worker protocol.** Monotonic `requestId`; stale results ignored; buffers transferred,
   not cloned; worker stateless between jobs; yield every 64 rows so `cancel` is
   deliverable; one in-flight job; replace the worker after a crash.
10. **No silent failures.** Every error has a code (spec §4.6), a human message, and a next
    action. Warnings appear in the status bar and export result. Empty `catch` is forbidden.
11. **Accessibility is part of the contract.** Labels, visible focus, keyboard operation
    for the divider and native selects, `aria-live` status, no traps, reduced motion,
    color never the only signal. Target WCAG 2.2 AA for the UI.
12. **License stays GPL-3.0-only.** Original code only. Do not change `LICENSE`,
    `package.json` license, or the README license statement without owner approval.
13. **Generated artifacts are not committed**, except `assets/blue-noise-64.bin`, which is
    a runtime asset generated deterministically by `tools/gen-blue-noise.mjs` and committed
    with its checksum/provenance. Never hand-edit it.
14. **Contracts and identifiers are frozen.** Do not change the palette JSON schema,
    filenames, chunk layout, determinism guarantee, `peiq-` prefix, or `peiq/*` namespace
    without updating the spec and decision log.
15. **Palette identity is not array position.** `PaletteEntry.id` survives reordering;
    `index` is the export position. When palette editing lands post-1.0, locks keep
    indices during sort. Import folds exact duplicates into the first occurrence without
    aliases; the editor rejects duplicate colors. Removal renumbers deterministically.
16. **Caps are enforced before allocation.** File ≤ 64 MiB, pixels ≤ 16,777,216, palette
    1–256, index map length = `w*h`. Reject decompression bombs and invalid dimensions.
17. **The learning layer must not get in the way.** Hints and the Help drawer are
    opt-in and closed by default; nothing auto-opens or covers the canvas. Content is
    static data in `js/content/`, rendered with `createElement`/`textContent` — no
    `innerHTML`, Markdown parser, iframe, embed, or runtime fetch. External links open
    only on explicit click with `rel="noopener noreferrer"`; no prefetch/preconnect.
    Update the matching guide topic whenever an algorithm or contract changes.
18. **Follow the Blender design system, not a clone.** Follow `DESIGN.md` (§1, §8).
    Do not copy Blender CSS, logo, wordmark, artwork, screenshots, or theme files. No
    external images, videos, or icon packs; use CSS/SVG/canvas/own screenshots. The
    self-hosted Inter font must ship with its OFL license.
19. **Themes are complete, never mixed.** Dark and light each define every
    theme-sensitive token; components use tokens only, with no `[data-theme]` component
    overrides. `js/theme-init.js` resolves `peiq.theme` before paint (external classic
    head script, no inline JS). The header toggle is a 3-state auto/light/dark button; it
    persists `peiq.theme`, updates `meta[name="theme-color"]`, and listens to system
    changes only in `auto`. Theme switching is instant: no color cross-fade, no layout
    shift. `test/theme.test.js` asserts token parity.

## 6. Coding conventions

- English for code, comments, docs, UI strings, and commits.
- Native ES modules; **named exports only**; no default exports.
- Every `.js` starts with `// @ts-check`; use JSDoc typedefs from `js/core/types.js`;
  avoid `any`; validate external input at boundaries.
- Formatting: 2 spaces, single quotes, semicolons, trailing commas, ~100 columns.
- Naming: `kebab-case.js`, `camelCase` functions, `PascalCase` typedefs,
  `SCREAMING_SNAKE_CASE` constants.
- `const` over `let`; never `var`; use `===`/`!==`; guard `NaN`/`Infinity`.
- Core functions are pure: no argument mutation; document any locally owned buffer
  mutation. Prefer functions + plain data over classes.
- No `console.log` in shipped code; `js/core/log.js` is debug-gated and off by default.
- No `innerHTML` with user-controlled strings; no inline event handlers. Avoid inline
  styles; the only exceptions are dynamic palette swatches via
  `style.setProperty('--swatch', hex)`, the user-chosen full-screen preview background
  via `style.setProperty('--peiq-preview-bg', hex)`, and the color picker's hue stop via
  `style.setProperty('--picker-hue', …)`. Style with `css/tokens.css` and `DESIGN.md`
  components.
- All colors come from `--peiq-*` variables in `DESIGN.md`; no hard-coded hex in CSS or JS.
- No dead code, speculative abstractions, or TODOs without a spec/backlog entry.
- Every defect, shortcoming, or unrequested gap is recorded in
  [`docs/spec/product.md`](docs/spec/product.md) §20 before the work starts; the commit that
  closes it names the ID and removes the row.
- Comments explain *why*; cite the spec section or paper for non-obvious math.
- No emoji in code, UI strings, comments, documentation, or commit messages unless the
  user explicitly requests them. Use plain words or ASCII markers instead.

## 7. Testing and verification

- Run the **full** suite with `npm test`; a subset is not “done”.
- Every algorithm needs a known-answer/property test, a determinism test, and a
  compliance check where applicable.
- Every export needs an encode → decode → compare round-trip test.
- Golden hashes change only intentionally, with a decision-log entry.
- UI changes need a manual browser pass at 1280 px and 360 px, keyboard-only, plus the
  relevant items from spec §10.6. Follow [`docs/agent/browser-check.md`](docs/agent/browser-check.md)
  (skill `peiq-browser-check`) instead of writing a new driver. The automated smoke suite
  in `npm test` catches regressions in canvas painting, worker wiring, themes, focus,
  the stage overlay, and layout overflow, but it does not replace the visual pass. For
  visual-only changes, use the preview-first loop in the same file: show temporary captures,
  get approval, then run the full suite and refresh committed captures once before the
  commit.
- Set `CHROME_PATH` when Chrome or Edge is not in a standard location; `PEIQ_CHROME_FLAGS`
  adds flags such as `--no-sandbox` for a container.
- Any UI change that alters a README screenshot or the social preview must refresh
  `assets/screenshots/*.png` and `assets/og-image.png` from the current UI in the same
  change, then update [`assets/PROVENANCE.md`](assets/PROVENANCE.md). A stale capture is a
  documentation defect, not a follow-up.
- Theme changes need `test/theme.test.js` parity plus a manual auto → light → dark →
  reload check in both themes.
- Report the command and its result. “Should work” is not verification.

## 8. Definition of done

A change is done only when:

1. `npm test` passes (the full suite, not a subset).
2. New behavior has a test: known-answer, property, golden, or round-trip.
3. Determinism is preserved; no `Math.random`, no wall-clock decisions.
4. No dependency, build step, CDN, or network call was added.
5. The contracts in `docs/spec/contracts.md` §12 still hold; export validation still runs.
6. UI changes pass the automated smoke suite and the manual browser check at 1280 px and
   360 px, keyboard-only, in both themes.
7. README screenshots and the social preview match the current UI.
8. Warnings and errors are surfaced; no silent catch.
9. Non-obvious math cites a spec section or a paper.
10. The owning spec file and the decision log are updated when a rule or contract changed.
11. The change is committed locally with a descriptive body.

## 9. Documentation

- Spec first: behavior belongs in the matching `docs/spec/` file; visual design belongs in
  `DESIGN.md`; `README.md` is user-facing; this file is process;
  [`docs/agent/status.md`](docs/agent/status.md) is status; `docs/history/` is a record.
- The single-file [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) is archived and must
  not be edited; the spec set and `docs/agent/status.md` replace it.
- Update the spec file and the decision log in the same change when a fact or contract
  changes. One fact has one home: do not restate a rule in `README.md` or in a spec file
  when another file already owns it, link instead. §5 of this file is the deliberate
  exception: it is the enforcement checklist an agent reads before touching a rule, and
  each entry summarizes the spec section that owns the detail.
- Use clickable canonical Markdown links on first mention; relative links for internal
  references; never bare URLs.
- Do not create new design docs and do not fork the spec. Add a section to the spec file
  that owns the topic; create a new spec file only with owner approval.

## 10. Git

- Local commits are allowed and encouraged after a coherent, verified change.
- **Do not push**, add/change remotes, publish branches, tags, releases, or PRs.
- Commit messages: English, plain imperative, **no conventional prefixes** (`feat:`,
  `fix:`, etc.). Start with a verb and always include a non-empty body explaining why,
  scope, and spec/milestone references. Describe the product change, not the machine:
  keep browser versions, OS, local paths, installed-tool availability, and other
  environment details out of commits. Verification evidence belongs in the task report
  and, when it is a release record, in the release checklist.

  ```text
  Add Wu quantizer and its moment tests

  Wu gives the balanced photo path a deterministic, near-optimal box split.
  The implementation follows docs/spec/algorithms.md §6.4.3 and compares against
  brute-force MSE on small fixtures.

  Refs: docs/spec/algorithms.md §6.4.3; docs/spec/contracts.md §10.2; M2
  ```

- Release commits that bump the version get an annotated local tag
  (`git tag -a v1.0.0 -m "PaletteExtractorAndImageQuantizer 1.0.0"`). The tag,
  `package.json`, and `APP_VERSION` must match. Never move, delete, or reuse a tag.
- **Version bump.** The tagged commit must contain both `package.json` and
  `js/core/version.js` with matching versions; a bump updates both in that commit.
  Never tag a commit that lacks either update. Tags stay local; do not push them.
  The full checklist is [`docs/agent/release.md`](docs/agent/release.md) (skill `peiq-release`).
- Do not rewrite history. Check `git status` before committing; never commit generated
  files (except the blue-noise asset), logs, OS junk, or secrets.
- One coherent change per commit; keep refactors separate from behavior changes.

## 11. Agent workflow

1. Read the relevant `docs/spec/` file and check
   [`docs/agent/status.md`](docs/agent/status.md) for the current state. Read
   `DESIGN.md` before UI work.
2. Make the smallest coherent change that advances that milestone; do not start another.
3. Implement, add tests, run `npm test`, then verify UI work in a browser.
4. Update the owning spec file and the decision log when behavior or contracts change.
5. Commit locally with a descriptive body.
6. Report evidence: commands, results, limitations.
7. If ambiguous, choose the option that preserves frozen contracts and document it. Ask
   only for product/legal/scope decisions.
8. Do not add dependencies, services, or telemetry to work around a problem.
9. Do not refactor unrelated code or “improve” contracts opportunistically.
10. Leave the repository green; fix flakiness instead of skipping silently.
11. Keep context small. Load skill `peiq-context-map` or read
    [`docs/agent/context-map.md`](docs/agent/context-map.md) to locate files and specs, use
    `node tools/spec.mjs <plan|algorithms|ui|contracts|design|research> <section>` instead
    of reading a whole document, grep before reading, and read large files in slices. A
    spec file is one topic: open the one you need, never sweep `docs/spec/`. Do not read
    `DESIGN.md`, `RESEARCH_REPORT.md`, `docs/history/`, `js/main.js`, or a `messages.*.js`
    table end to end. Send “where/how” questions to the `explore` subagent and keep the
    main context for edits.

## 12. Current state and next task

- Canonical status, the test count, and the unreleased list live in
  [`docs/agent/status.md`](docs/agent/status.md); decisions in
  [`docs/history/decisions.md`](docs/history/decisions.md); closed milestones in
  [`docs/history/milestones.md`](docs/history/milestones.md). The single-file plan is
  archived. Do not duplicate feature lists or counts here.
- Released `v1.10.1`; M6.3-M6.7, the 1.7.x–1.10.x increments, the palette handoff, output
  resize, saved palette library, and palette picker are complete. Status and the test count
  live in `docs/agent/status.md`.
- Next: no active milestone; the scheduled tasks, open proposals, accepted limitations,
  and parked scope live in `docs/agent/status.md` and
  [`docs/spec/product.md`](docs/spec/product.md) §19-§20 — start there when asked what to
  work on next.
- Do not assume UI files are missing: `index.html`, `css/`, `js/ui/`, and the worker
  exist.
- The public name is fixed to the repository name; the short mark is `PEIQ`.

## 13. Useful commands

```bash
npm test
node --test test/color.test.js
npm run test:unit
npm run test:browser
npm run dev                    # http://localhost:5173/ + LAN URLs
node tools/dev-server.mjs 8080
node tools/dev-server.mjs 8080 --host=localhost   # loopback only
node tools/gen-blue-noise.mjs
node tools/capture-scenes.mjs --source <hydrangea.png> --out <dir>  # README scenes
node tools/spec.mjs plan 6.5        # one spec section, any file
node tools/spec.mjs algorithms 6.6  # one spec file by topic
node tools/spec.mjs plan --list     # combined spec contents
node tools/spec.mjs status          # current state and next task
node tools/spec.mjs archive 0       # the archived plan, when history needs it
git status
```
