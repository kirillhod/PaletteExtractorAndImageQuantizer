# PEIQ — appendix

Reference tables moved verbatim from the archived
[implementation plan](../../IMPLEMENTATION_PLAN.md). Read only when the exact data is
needed.

---

## Appendix A — Glossary

| Term | Meaning |
|---|---|
| Palette | Ordered set of 1–256 colors with stable IDs |
| Extraction | Choosing a palette from an image histogram |
| Mapping | Assigning each pixel to a fixed palette entry |
| Dithering | Trading per-pixel accuracy for low-frequency accuracy |
| Index map | One palette index per pixel, row-major |
| Indexed PNG | PNG color type 3 with `PLTE` and optional `tRNS` |
| Strip | `N×1` or `1×N` PNG, one pixel per palette entry |
| Oklab | Perceptual color space used for decisions |
| ΔE00 | CIEDE2000 color difference, used for reporting |
| Transparent index | The palette index reserved for fully transparent pixels |
| Compliance | Every opaque output pixel uses an exported palette entry |

---

## Appendix B — Normative references

- [sRGB specification](https://www.w3.org/Graphics/Color/sRGB)
- [Oklab](https://bottosson.github.io/posts/oklab/)
- [CIEDE2000 test data (Sharma et al.)](https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/)
- [PNG specification, 3rd edition](https://www.w3.org/TR/png-3/)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [DTCG format](https://tr.designtokens.org/format/)
- [Aseprite CLI](https://www.aseprite.org/docs/cli/)
- [Godot GradientTexture1D](https://docs.godotengine.org/en/stable/classes/class_gradienttexture1d.html)
- [Unity Texture2D](https://docs.unity3d.com/ScriptReference/Texture2D.html)
- [Godot palette swap shader](https://github.com/KoBeWi/Godot-Palette-Swap-Shader)

Algorithm references are in [RESEARCH_REPORT.md §References](../../RESEARCH_REPORT.md#references).
The Help drawer renders a curated subset of these links plus the algorithm papers above;
`js/content/references.js` is the single source for URLs shown in the UI. It also carries
the credits for the font, palettes, blue-noise generator, and design. Print-only papers
are cited without a URL rather than linking an unauthorized scan.

---

## Appendix C — Built-in palette data

All values are lowercase `#rrggbb`, in export order.

**PICO-8 (16)**

```
#000000 #1d2b53 #7e2553 #008751 #ab5236 #5f574f #c2c3c7 #fff1e8
#ff004d #ffa300 #ffec27 #00e436 #29adff #83769c #ff77a8 #ffccaa
```

**Game Boy DMG (4)**

```
#0f380f #306230 #8bac0f #9bbc0f
```

**Commodore 64, VICE default (16)**

```
#000000 #ffffff #880000 #aaffee #cc44cc #00cc55 #0000aa #eeee77
#dd8855 #664400 #ff7777 #333333 #777777 #aaff66 #0088ff #bbbbbb
```

**ZX Spectrum (15; black shared by normal and bright sets)**

```
#000000 #0000d7 #d70000 #d700d7 #00d700 #00d7d7 #d7d700 #d7d7d7
#0000ff #ff0000 #ff00ff #00ff00 #00ffff #ffff00 #ffffff
```

**EGA (16)**

```
#000000 #0000aa #00aa00 #00aaaa #aa0000 #aa00aa #aa5500 #aaaaaa
#555555 #5555ff #55ff55 #55ffff #ff5555 #ff55ff #ffff55 #ffffff
```

**NES (54; NESdev 2C02G reference palette, duplicate outputs removed)**

```
#545454 #001e74 #081090 #300088 #440064 #5c0030 #540400 #3c1800
#202a00 #083a00 #004000 #003c00 #00323c #000000 #989698 #084cc4
#3032ec #5c1ee4 #8814b0 #a01464 #982220 #783c00 #545a00 #287200
#087c00 #007628 #006678 #eceeec #4c9aec #787cec #b062ec #e454ec
#ec58b4 #ec6a64 #d48820 #a0aa00 #74c400 #4cd020 #38cc6c #38b4cc
#3c3c3c #a8ccec #bcbcec #d4b2ec #ecaeec #ecaed4 #ecb4b0 #e4c490
#ccd278 #b4de78 #a8e290 #98e2b4 #a0d6e4 #a0a2a0
```

**CGA (16; IBM RGBI, color 6 is brown)**

```
#000000 #0000aa #00aa00 #00aaaa #aa0000 #aa00aa #aa5500 #aaaaaa
#555555 #5555ff #55ff55 #55ffff #ff5555 #ff55ff #ffff55 #ffffff
```

**Apple II (16; AppleWin low-resolution palette)**

```
#000000 #930b7c #1f35d3 #bb36ff #00760c #7e7e7e #07a8e0 #9dacff
#624c00 #f9561d #7e7e7e #ff81ec #43c800 #dccd16 #5df784 #ffffff
```

**MSX (16; TMS9918A fixed palette, index 0 transparent)**

```
#000000 #010101 #3eb849 #74d07d #5955e0 #8076f1 #b95e51 #65dbef
#db6559 #ff897d #ccc35e #ded087 #3aa241 #b766b5 #cccccc #ffffff
```

**Teletext (8; Level 1 full-intensity colors)**

```
#000000 #ff0000 #00ff00 #ffff00 #0000ff #ff00ff #00ffff #ffffff
```

Sources: [PICO-8 manual](https://www.lexaloffle.com/dl/docs/pico-8_manual.html),
[Pan Docs](https://gbdev.io/pandocs/), [VICE](https://vice-emu.sourceforge.io/),
[ZX Spectrum ULA](https://worldofspectrum.org/), [IBM EGA](https://en.wikipedia.org/wiki/Enhanced_Graphics_Adapter),
[NESdev PPU palettes](https://www.nesdev.org/wiki/PPU_palettes),
[IBM CGA](https://en.wikipedia.org/wiki/Color_Graphics_Adapter),
[Apple II colors](https://meresh.com/a2colors.html) (AppleWin low-resolution values),
[MSX TMS9918A palette](https://paulwratt.github.io/programmers-palettes/HW-MSX/HW-MSX.html),
and [Teletext](https://en.wikipedia.org/wiki/Teletext).

**Generated**

- Grayscale 4/8/16: evenly spaced 0..255, rounded.
- 1-bit: `#000000 #ffffff`.
- RGB332 (256): `r = (i >> 5) * 255/7`, `g = ((i >> 2) & 7) * 255/7`,
  `b = (i & 3) * 255/3`, rounded.

---

## Appendix D — Bayer matrices

```
B2 = [0 2]      B4 = [ 0  8  2 10]
     [3 1]           [12  4 14  6]
                     [ 3 11  1  9]
                     [15  7 13  5]
```

`B8` is generated by the same recursion; no hand-written table.

---

## Appendix E — Error-diffusion kernels

See §6.6.2. Kernel sums are tested; Atkinson intentionally sums to 6/8.
