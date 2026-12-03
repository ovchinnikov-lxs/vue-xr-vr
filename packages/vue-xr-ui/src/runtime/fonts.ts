/**
 * Inter with Latin and Cyrillic, as uikit MSDF fonts. uikit's own default
 * font covers Latin only: Russian text would render as blanks.
 *
 * Each weight is a small JSON chunk of glyph metrics (~50 KB) and a WebP
 * atlas (~150 KB) loaded as an image, both fetched the first time text in
 * that weight is shown. Rebuild with scripts/build-fonts.mjs.
 *
 * The atlases are referenced with `new URL(..., import.meta.url)`: the dev
 * server serves them as they are, and the library build emits them as files
 * (vite.config.ts) so the app's bundler copies them, instead of inlining.
 */
const atlas = {
  400: () => new URL('../fonts/inter-400.webp', import.meta.url).href,
  500: () => new URL('../fonts/inter-500.webp', import.meta.url).href,
  600: () => new URL('../fonts/inter-600.webp', import.meta.url).href,
  700: () => new URL('../fonts/inter-700.webp', import.meta.url).href,
}

const load = (metrics: Promise<{ default: object }>, page: () => string) =>
  metrics.then((m) => ({ ...m.default, pages: [page()] }))

export const interFontFamily = {
  normal: () => load(import('../fonts/inter-400.json'), atlas[400]),
  medium: () => load(import('../fonts/inter-500.json'), atlas[500]),
  'semi-bold': () => load(import('../fonts/inter-600.json'), atlas[600]),
  bold: () => load(import('../fonts/inter-700.json'), atlas[700]),
}

export const defaultFontFamilies = { inter: interFontFamily }
