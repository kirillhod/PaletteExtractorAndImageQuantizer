# Asset provenance

## Fonts

| File | Purpose |
|---|---|
| `fonts/InterVariable-latin.woff2` | Inter variable font, weight 100–900, Latin subset (~48 KB) |
| `fonts/OFL.txt` | SIL Open Font License for Inter |

- Source: [Google Fonts — Inter](https://fonts.google.com/specimen/Inter), v20 Latin
  subset, downloaded 2026-11-13.
- The font is **self-hosted**: no Google Fonts `@import`, no CDN, no runtime request.
- `DESIGN.md` §3 defines the `@font-face` rule and fallback stack.
- If the font is replaced or updated, keep `OFL.txt` and update this note.

## Icons

`favicon.svg` is the PEIQ monogram supplied by the project owner as `PEIQ_Logo.svg` on
2026-11-17: the four letters in one row, `#ED8F31` on `#1C1E22`, corner radius 50 of 256.
The delivered drawing is kept unchanged; only the root element differs, dropping the
fixed 256 px size and adding `role="img"` and `aria-label="PEIQ"`. A 512 px render of the
asset matches the delivered file pixel for pixel, so its outlines, 8/256 stroke, and
mask stay exactly as supplied. The same file is the browser icon, the 26 px header mark,
and the mark on the social card.

`favicon.png` is the owner's 256×256 raster of the same mark, kept as delivered and linked
as the PNG icon and the Apple touch icon. Google Search lists BMP, GIF, ICO, PNG, JPEG,
PPM, and TIFF as supported favicon formats and does not read SVG, so the raster exists for
search alone. Google also takes one icon per hostname and reads it from the host home page,
so `kirillhod.github.io` must reference a raster itself; a link inside this subdirectory
does not reach search results.

## Screenshots

`screenshots/workspace-dark.png` and `screenshots/map-dither-dark.png` are captures of
the running app using a hydrangea photo supplied by the project owner for documentation.
The workspace capture shows the PEIQ mark in the header, the palette editor open with a
selected swatch and the Copy HEX button beside its field, the compact sort select with its
direction button, the full-screen preview button, the Save palette button, the optional
**Resize output** control left off, and the Full screen and Hide canvas stage buttons; the
map capture shows the Game Boy DMG target palette button with its swatches and count,
Floyd–Steinberg dithering, the transparent index at None, and Load palette file. Both show
the footer's Reset settings link, confirmed session clear, themed native select controls,
and readable number input without spin buttons. No third-party artwork, screenshots, or
stock images are included. Refreshed 2026-12-15 at 1440×900 from the current UI.

Refresh both captures at 1440×900 in dark theme and English whenever the interface
changes, keeping the same hydrangea composition. A stale capture is a documentation
defect; see `AGENTS.md` §7.

## Social preview

`og-image.png` is the 1200×630 Open Graph and Twitter Card. It is a static HTML card
using the self-hosted Inter font: the PEIQ mark, the product name, the page URL, a
workspace capture from 2026-11-28 (K-means with 12 colors and hue grouped order, with the
older header), and the matching palette strip. It is intentionally kept as the historical
social card; the README captures above are the current UI. Regenerate it only when the
owner asks for a new card. No third-party artwork, screenshots, or stock images are
included. Refreshed 2026-11-28.

## Blue noise

`blue-noise-64.bin` is a 64×64 byte mask generated deterministically by
`tools/gen-blue-noise.mjs` (void-and-cluster, seed `0x5eed`). It is also embedded as
base64 in `js/core/dither/blue-noise-mask.js` so the browser never fetches it.

- SHA-256: `0dc8e180b19234febe7cd007dd1aa4bd5acdbfcaeee423a86fead748c2b0c1c4`
- Regenerate with `node tools/gen-blue-noise.mjs`; do not hand-edit the mask.
