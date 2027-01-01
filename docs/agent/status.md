# PEIQ — status

Live status for the repository. The normative specification is [`docs/spec/`](../spec/),
the append-only record is [`docs/history/`](../history/), and the process contract is
[`AGENTS.md`](../../AGENTS.md). The single-file
[`IMPLEMENTATION_PLAN.md`](../../IMPLEMENTATION_PLAN.md) is archived at `v1.7.2` and is not
updated.

## Current state (2027-01-01)

| Item | State |
|---|---|
| Spec | `docs/spec/` by topic plus `docs/history/`; scope reset 2026-11-14; content current as of `v1.10.3` |
| Research report | Evidence, frozen 2026-11-14; see its status header for what shipped differently |
| Scaffold | `index.html`, CSS, `package.json`, `.gitignore`, dev server, CI |
| Core | Color, histogram, five extractors, refinement, exact/LUT mapping, dithering, PNG index/encode/decode with compressed IDAT and stored fallback, palettes, perceptual ordering, picked-marker serialization |
| UI | Stage + compact collapsible rail with a header toggle, left export column with validated clipboard copy, contextual tooltips, English/Russian localization, themes, extract/map modes, ten built-in palettes including five hardware packs, a separate local saved-palette library with a two-tab Built-in/My palettes picker replacing the target dropdown, import auto-save, Save palette from the current colors with Update/Save as new, remove/clear confirmations, optional output resize with area/nearest, a palette-source choice, and a view that keeps its zoom and pan across resolution changes, dithering, indexed PNG, `.hex`/`.gpl`/`.pal`/`.ase`/`.json` palette files, full-screen palette preview with layouts, captions, and click-to-copy values, in-page color picker, pointer drag palette reordering, copy button beside the editor HEX field, full-screen and hidden canvas with an aligned growing palette, 64x zoom, steady validated export panel, formatted Help with numbered extraction, output resize, and mapping sections and mode badges, collapsed references and credits, footer session clearing and Reset settings with confirmation, themed native select controls, picked-color markers, workspace error map with numbered worst-pixel markers |
| Tests | 328 passing (`node --test`) plus a 37-check headless browser smoke run by `npm test` |
| Version | `js/core/version.js`; `v1.10.3` tagged; M6.3–M6.7 complete, then 1.7.0–1.7.2, 1.8.0, 1.9.0, 1.9.1, 1.10.0, 1.10.1, 1.10.2, and 1.10.3 shipped as increments; `ALGORITHM_VERSION` 5 |
| Next | No active milestone; R-4, R-5, and R-9 stay unassigned, and M7 with the §19 not-planned items stays parked |

## Reading

- `node tools/spec.mjs plan 6.5` finds a numbered section in whichever spec file holds it;
  section numbers never renumber, so old references stay valid. `plan --list` prints the
  contents.
- Read [`product.md`](../spec/product.md) and [`architecture.md`](../spec/architecture.md)
  before code, then the topic file. [`context-map.md`](context-map.md) maps a task to its
  files and test command.
- `docs/history/` is a record, not a plan. The archived single-file plan is a historical
  snapshot, not a source of truth.
