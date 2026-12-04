// @ts-check
/**
 * Built-in palettes. Values are factual hardware/community palettes; sources and export
 * order are listed in docs/spec/appendix.md Appendix C.
 *
 * - PICO-8: community-documented default palette (Lexaloffle Games).
 * - Game Boy DMG: common four-shade approximation of the original LCD.
 * - Commodore 64: VICE emulator default palette values.
 * - ZX Spectrum: ULA hardware colors, normal and bright.
 * - EGA: IBM EGA 16-color default palette.
 * - NES: NESdev 2C02G reference palette, duplicate outputs removed.
 * - CGA: IBM CGA 16-color RGBI palette; color 6 is the brown variant.
 * - Apple II: AppleWin low-resolution palette (two grays share one value).
 * - MSX: TMS9918A fixed palette; index 0 is transparent, drawn as black.
 * - Teletext: eight full-intensity Level 1 colors.
 *
 * Product names and trademarks belong to their owners; this project is not affiliated
 * with them.
 */

/**
 * @typedef {{ id:string, name:string, colors:string[] }} BuiltinPalette
 */

/** @type {BuiltinPalette[]} */
export const BUILTIN_PALETTES = [
  {
    id: 'pico-8',
    name: 'PICO-8',
    colors: [
      '#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7',
      '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c',
      '#ff77a8', '#ffccaa',
    ],
  },
  {
    id: 'gameboy-dmg',
    name: 'Game Boy DMG',
    colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  {
    id: 'c64',
    name: 'Commodore 64 (VICE)',
    colors: [
      '#000000', '#ffffff', '#880000', '#aaffee', '#cc44cc', '#00cc55', '#0000aa',
      '#eeee77', '#dd8855', '#664400', '#ff7777', '#333333', '#777777', '#aaff66',
      '#0088ff', '#bbbbbb',
    ],
  },
  {
    id: 'zx-spectrum',
    name: 'ZX Spectrum',
    colors: [
      '#000000', '#0000d7', '#d70000', '#d700d7', '#00d700', '#00d7d7', '#d7d700',
      '#d7d7d7', '#0000ff', '#ff0000', '#ff00ff', '#00ff00', '#00ffff', '#ffff00',
      '#ffffff',
    ],
  },
  {
    id: 'ega',
    name: 'EGA',
    colors: [
      '#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500',
      '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff',
      '#ffff55', '#ffffff',
    ],
  },
  {
    id: 'nes',
    name: 'NES (2C02)',
    colors: [
      '#545454', '#001e74', '#081090', '#300088', '#440064', '#5c0030', '#540400',
      '#3c1800', '#202a00', '#083a00', '#004000', '#003c00', '#00323c', '#000000',
      '#989698', '#084cc4', '#3032ec', '#5c1ee4', '#8814b0', '#a01464', '#982220',
      '#783c00', '#545a00', '#287200', '#087c00', '#007628', '#006678', '#eceeec',
      '#4c9aec', '#787cec', '#b062ec', '#e454ec', '#ec58b4', '#ec6a64', '#d48820',
      '#a0aa00', '#74c400', '#4cd020', '#38cc6c', '#38b4cc', '#3c3c3c', '#a8ccec',
      '#bcbcec', '#d4b2ec', '#ecaeec', '#ecaed4', '#ecb4b0', '#e4c490', '#ccd278',
      '#b4de78', '#a8e290', '#98e2b4', '#a0d6e4', '#a0a2a0',
    ],
  },
  {
    id: 'cga',
    name: 'CGA',
    colors: [
      '#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500',
      '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff',
      '#ffff55', '#ffffff',
    ],
  },
  {
    id: 'apple-ii',
    name: 'Apple II',
    colors: [
      '#000000', '#930b7c', '#1f35d3', '#bb36ff', '#00760c', '#7e7e7e', '#07a8e0',
      '#9dacff', '#624c00', '#f9561d', '#7e7e7e', '#ff81ec', '#43c800', '#dccd16',
      '#5df784', '#ffffff',
    ],
  },
  {
    id: 'msx',
    name: 'MSX',
    colors: [
      '#000000', '#010101', '#3eb849', '#74d07d', '#5955e0', '#8076f1', '#b95e51',
      '#65dbef', '#db6559', '#ff897d', '#ccc35e', '#ded087', '#3aa241', '#b766b5',
      '#cccccc', '#ffffff',
    ],
  },
  {
    id: 'teletext',
    name: 'Teletext',
    colors: [
      '#000000', '#ff0000', '#00ff00', '#ffff00', '#0000ff', '#ff00ff', '#00ffff',
      '#ffffff',
    ],
  },
];

/**
 * @param {string} id
 * @returns {BuiltinPalette|undefined}
 */
export function getBuiltinPalette(id) {
  return BUILTIN_PALETTES.find((palette) => palette.id === id);
}
