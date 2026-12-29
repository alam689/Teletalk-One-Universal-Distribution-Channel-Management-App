/**
 * Teletalk One — design tokens, ported from the web portal's `tokens.css`.
 *
 * The values are the same values. A retailer who uses the portal on a counter
 * PC and this app on a phone is looking at one product, and two palettes that
 * drifted apart would be the first thing to say otherwise.
 *
 * What does not port is the mechanism. There is no cascade here, so a token is
 * a property on an object and a component reads it through `useTheme()`.
 * Nothing may write a raw hex value — the contrast work behind these numbers
 * is not re-derivable from looking at them.
 *
 *   brandBright  vivid Teletalk green. 3.0:1 on white → NON-TEXT ONLY
 *   brand        deepened emerald, 5.4:1 on white → anything text-bearing
 *   brandPanel   panel ground; stays dark in BOTH themes because it always
 *                carries white text, while `brand` flips light
 */

export interface Palette {
  paper: string
  surface: string
  surface2: string
  surface3: string
  ink: string
  inkSoft: string
  muted: string
  rule: string
  ruleSoft: string
  /** The edge of a *control*, not a divider. 3:1 minimum — WCAG 1.4.11. */
  ruleControl: string

  brand: string
  brandBright: string
  brandDeep: string
  brandHover: string
  brandWash: string
  brandPanel: string
  /** Text and icons on a `brand` fill. Flips with `brand`; `onBrand` does not. */
  brandInk: string
  onBrand: string
  onBrandSoft: string
  accentYellow: string

  danger: string
  dangerWash: string
  warn: string
  warnWash: string
  ok: string
  okWash: string
  focus: string
}

/**
 * Category wells and inks. Sixty-two identical green tiles are unscannable —
 * a retailer hunting for "commission" aims at a colour first and reads second.
 * Inks clear 4.5:1 on their own well in both themes.
 */
export interface CategoryColour {
  well: string
  ink: string
}

export type CategoryName =
  | 'sim'
  | 'mnp'
  | 'recharge'
  | 'stock'
  | 'finance'
  | 'report'
  | 'campaign'
  | 'service'

export const light: Palette = {
  paper: '#eef1ea',
  surface: '#fafbf7',
  surface2: '#f1f5ee',
  surface3: '#e6ece3',
  ink: '#26352e',
  inkSoft: '#45584f',
  muted: '#586a61',
  rule: '#dde5db',
  ruleSoft: '#e6ece3',
  ruleControl: '#74897e',

  brand: '#2a7053',
  brandBright: '#4fae7c',
  brandDeep: '#1c4a37',
  brandHover: '#225d45',
  brandWash: '#e3eee4',
  brandPanel: '#2a6b50',
  brandInk: '#f8faf6',
  onBrand: '#f8faf6',
  onBrandSoft: 'rgba(255, 255, 255, 0.93)',
  accentYellow: '#f0d48a',

  danger: '#94402f',
  dangerWash: '#f6e6e0',
  warn: '#825414',
  warnWash: '#f5ebd8',
  ok: '#2a7053',
  okWash: '#e1eee3',
  focus: '#2a7053',
}

export const dark: Palette = {
  paper: '#131a17',
  surface: '#1b2420',
  surface2: '#222d28',
  surface3: '#2a3731',
  ink: '#d3dcd6',
  inkSoft: '#b7c4bc',
  muted: '#94a69d',
  rule: '#2d3b35',
  ruleSoft: '#26322d',
  ruleControl: '#698879',

  brand: '#7cc7a0',
  brandBright: '#86cfa9',
  brandDeep: '#14241d',
  brandHover: '#8fd3b0',
  brandWash: '#20382d',
  brandPanel: '#23513e',
  brandInk: '#04241a',
  onBrand: '#f1f5f0',
  onBrandSoft: 'rgba(255, 255, 255, 0.93)',
  accentYellow: '#e6cd8c',

  danger: '#e5a190',
  dangerWash: '#382620',
  warn: '#d9b27a',
  warnWash: '#352c1d',
  ok: '#7cc7a0',
  okWash: '#20362b',
  focus: '#86cfa9',
}

export const categories: Record<'light' | 'dark', Record<CategoryName, CategoryColour>> = {
  light: {
    sim: { well: '#e2f3e9', ink: '#0b6b46' },
    mnp: { well: '#e2edfa', ink: '#1a5487' },
    recharge: { well: '#fbeeda', ink: '#855100' },
    stock: { well: '#ece8f8', ink: '#4f3f97' },
    finance: { well: '#f4efd8', ink: '#6f5a00' },
    report: { well: '#e6e8f7', ink: '#3a3f96' },
    campaign: { well: '#fae4ec', ink: '#932650' },
    service: { well: '#ddf0f7', ink: '#0b5d77' },
  },
  dark: {
    sim: { well: '#12332a', ink: '#4ecf94' },
    mnp: { well: '#12283c', ink: '#6fb4ec' },
    recharge: { well: '#33260f', ink: '#e2ab5c' },
    stock: { well: '#241f3d', ink: '#a99aec' },
    finance: { well: '#2e2811', ink: '#d6bd52' },
    report: { well: '#1e2040', ink: '#9aa2ee' },
    campaign: { well: '#351623', ink: '#ec8fb0' },
    service: { well: '#0f2b36', ink: '#63bcd9' },
  },
}

export type PromoTone = 'forest' | 'night' | 'plum' | 'ember'

export type PromoPalette = Record<PromoTone, { soft: string; base: string; accent: string }> & {
  ink: string
  ctaInk: string
}

/**
 * Advertisement banners, the portal's `--promo-*` values: pastel grounds, not
 * campaign colours, because there is one in every gap on the page and a run of
 * saturated plates tires the eye.
 */
export const promos: Record<'light' | 'dark', PromoPalette> = {
  light: {
    forest: { soft: '#e5efe2', base: '#d3e5d6', accent: '#246047' },
    night: { soft: '#e6edf4', base: '#d5e1ee', accent: '#34577f' },
    plum: { soft: '#f4e9ee', base: '#ecdbe4', accent: '#7b4162' },
    ember: { soft: '#f7eee1', base: '#f0e1cd', accent: '#7c5021' },
    ink: '#2a3832',
    ctaInk: '#fafbf7',
  },
  dark: {
    forest: { soft: '#1c2b24', base: '#243a30', accent: '#93cdb0' },
    night: { soft: '#1b2632', base: '#253446', accent: '#a3c1e0' },
    plum: { soft: '#2c2029', base: '#3b2b37', accent: '#dcb0c8' },
    ember: { soft: '#2b241a', base: '#3b3022', accent: '#dfbd94' },
    ink: '#d9e1db',
    ctaInk: '#17211c',
  },
}

/* ---------------------------- non-colour scale --------------------------- */

export const space = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 24,
  s6: 32,
  s7: 48,
  s8: 64,
} as const

export const radius = {
  sm: 8,
  base: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const

/**
 * Type scale in points, converted from the web's rem values at a 16px root.
 * React Native does not scale these with the OS font setting by default; the
 * `Text` primitive in `components/` opts back in, because a retailer who has
 * enlarged their system font meant it.
 */
export const font = {
  xs: 12.5,
  sm: 14,
  base: 16,
  lg: 18.5,
  xl: 23,
  xxl: 31,
} as const

/** Bangla needs more leading — matras sit above and below the baseline. */
export const leading = {
  bn: { body: 1.7, tight: 1.35 },
  en: { body: 1.55, tight: 1.25 },
} as const

/**
 * 44pt, the same floor the web app uses. It is Apple's HIG minimum and it is
 * also just true: this app is used one-handed, outdoors, by someone holding a
 * customer's NID in the other hand.
 */
export const TAP_MIN = 44

/**
 * Identifiers are monospaced so a digit can be dictated over the phone without
 * ambiguity. The families differ per platform; the intent does not.
 */
export const monoFamily = { ios: 'Menlo', android: 'monospace', default: 'monospace' } as const
