import { categories, dark, light, promos, type PromoTone } from './tokens'

/** The palette is soft on purpose. This is what stops soft becoming illegible. */

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const TONES: PromoTone[] = ['forest', 'night', 'plum', 'ember']

describe.each([
  ['light', light],
  ['dark', dark],
] as const)('%s theme clears WCAG AA', (name, c) => {
  const p = promos[name]
  const pairs: [string, string, string, number][] = [
    ['ink on paper', c.ink, c.paper, 4.5],
    ['ink on surface', c.ink, c.surface, 4.5],
    ['inkSoft on surface', c.inkSoft, c.surface, 4.5],
    ['muted on paper', c.muted, c.paper, 4.5],
    ['muted on surface2', c.muted, c.surface2, 4.5],
    ['brand on surface', c.brand, c.surface, 4.5],
    ['brand on brandWash', c.brand, c.brandWash, 4.5],
    ['onBrand on brandPanel', c.onBrand, c.brandPanel, 4.5],
    ['brandInk on brand', c.brandInk, c.brand, 4.5],
    ['surface on danger (tab badge)', c.surface, c.danger, 4.5],
    ['danger on dangerWash', c.danger, c.dangerWash, 4.5],
    ['warn on warnWash', c.warn, c.warnWash, 4.5],
    ['ok on okWash', c.ok, c.okWash, 4.5],
    ['ruleControl on surface', c.ruleControl, c.surface, 3],
    ...TONES.flatMap((tone): [string, string, string, number][] => [
      [`banner ink on ${tone}`, p.ink, p[tone].base, 4.5],
      [`accent on ${tone}`, p[tone].accent, p[tone].base, 4.5],
      [`button on ${tone}`, p.ctaInk, p[tone].accent, 4.5],
    ]),
    ...Object.entries(categories[name]).map(([id, x]): [string, string, string, number] => [
      `category ${id}`,
      x.ink,
      x.well,
      4.5,
    ]),
  ]

  it.each(pairs)('%s', (_label, fg, bg, floor) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(floor)
  })
})
