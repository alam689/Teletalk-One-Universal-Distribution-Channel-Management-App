import { findAccount } from '../auth/demoAccounts'
import type { CommissionSummary, Period } from './counterTypes'
import { soldSince, type Sale } from './outletRecords'

/**
 * Mock commission, per demo account.
 *
 * Some accounts show "commission today" on their home screen, and that figure
 * has to be the one the commission screen itemises. So the amounts are keyed by
 * POS code, and `commissionFigures.test.ts` checks they agree with
 * `demoAccounts.ts` and add up. Those who oversee outlets read all of them added
 * together.
 */

type Line = CommissionSummary['lines'][number]

const LABEL = {
  activation: { bn: 'সিম অ্যাক্টিভেশন', en: 'SIM activation' },
  recharge: { bn: 'রিচার্জ', en: 'Recharge' },
  productSell: { bn: 'প্রোডাক্ট বিক্রয়', en: 'Product sales' },
  target: { bn: 'টার্গেট বোনাস', en: 'Target bonus' },
}

const line = (code: keyof typeof LABEL, count: number, amount: number): Line => ({
  code,
  label: LABEL[code],
  count,
  amount,
})

const summary = (
  period: Period,
  paid: number,
  pending: number,
  lines: Line[],
): CommissionSummary => ({
  period,
  total: paid + pending,
  paid,
  pending,
  lines,
})

export interface CommissionFigures {
  summary: Record<Period, CommissionSummary>
  /** Newest month first. The first is the running month, so it matches `summary.month`. */
  statement: { earned: number; paid: number; ref: string }[]
}

const RETAILER: CommissionFigures = {
  summary: {
    today: summary('today', 262.5, 150, [
      line('activation', 5, 250),
      line('recharge', 25, 112.5),
      line('productSell', 2, 50),
    ]),
    week: summary('week', 2470, 400, [
      line('activation', 34, 1700),
      line('recharge', 186, 837),
      line('productSell', 13, 333),
    ]),
    month: summary('month', 9840, 1400, [
      line('activation', 132, 6600),
      line('recharge', 742, 3339),
      line('productSell', 51, 1051),
      line('target', 1, 250),
    ]),
  },
  statement: [
    { earned: 11_240, paid: 9_840, ref: 'STL-2026-0812' },
    { earned: 12_980, paid: 12_980, ref: 'STL-2026-0714' },
    { earned: 10_450, paid: 10_450, ref: 'STL-2026-0613' },
    { earned: 9_870, paid: 9_870, ref: 'STL-2026-0515' },
  ],
}

const DEALER: CommissionFigures = {
  summary: {
    today: summary('today', 3100.75, 1720, [
      line('activation', 58, 2900),
      line('recharge', 305, 1370.75),
      line('productSell', 11, 550),
    ]),
    week: summary('week', 29_745, 4000, [
      line('activation', 406, 20_300),
      line('recharge', 2132, 9595),
      line('productSell', 77, 3850),
    ]),
    month: summary('month', 120_480, 16_000, [
      line('activation', 1640, 82_000),
      line('recharge', 8618, 38_780),
      line('productSell', 264, 13_200),
      line('target', 1, 2500),
    ]),
  },
  statement: [
    { earned: 136_480, paid: 120_480, ref: 'STL-2026-0821' },
    { earned: 148_200, paid: 148_200, ref: 'STL-2026-0723' },
    { earned: 131_650, paid: 131_650, ref: 'STL-2026-0622' },
    { earned: 127_900, paid: 127_900, ref: 'STL-2026-0524' },
  ],
}

const ONLINE_DEALER: CommissionFigures = {
  summary: {
    today: summary('today', 440.5, 200, [
      line('activation', 6, 300),
      line('recharge', 65, 290.5),
      line('productSell', 1, 50),
    ]),
    week: summary('week', 3983.5, 500, [
      line('activation', 41, 2050),
      line('recharge', 452, 2033.5),
      line('productSell', 8, 400),
    ]),
    month: summary('month', 16_370, 2000, [
      line('activation', 170, 8500),
      line('recharge', 1760, 7920),
      line('productSell', 29, 1450),
      line('target', 1, 500),
    ]),
  },
  statement: [
    { earned: 18_370, paid: 16_370, ref: 'STL-2026-0834' },
    { earned: 17_240, paid: 17_240, ref: 'STL-2026-0735' },
    { earned: 15_980, paid: 15_980, ref: 'STL-2026-0636' },
    { earned: 16_410, paid: 16_410, ref: 'STL-2026-0537' },
  ],
}

const SUB_DEALER: CommissionFigures = {
  summary: {
    today: summary('today', 836.25, 450, [
      line('activation', 16, 800),
      line('recharge', 86, 386.25),
      line('productSell', 2, 100),
    ]),
    week: summary('week', 7813.5, 1200, [
      line('activation', 110, 5500),
      line('recharge', 603, 2713.5),
      line('productSell', 16, 800),
    ]),
    month: summary('month', 32_460, 4000, [
      line('activation', 438, 21_900),
      line('recharge', 2480, 11_160),
      line('productSell', 56, 2800),
      line('target', 1, 600),
    ]),
  },
  statement: [
    { earned: 36_460, paid: 32_460, ref: 'STL-2026-0828' },
    { earned: 38_920, paid: 38_920, ref: 'STL-2026-0729' },
    { earned: 35_180, paid: 35_180, ref: 'STL-2026-0630' },
    { earned: 33_640, paid: 33_640, ref: 'STL-2026-0531' },
  ],
}

const RETAILER_POS = '20060794'

const BY_POS: Record<string, CommissionFigures> = {
  [RETAILER_POS]: RETAILER,
  '30020001': DEALER,
  '30110001': ONLINE_DEALER,
  '30120001': SUB_DEALER,
}

/**
 * Whose sales an account's figures are made of: an outlet's own, or all of them
 * for those who oversee outlets. The sales rep has the retailer on their route.
 */
export function outletsSeenBy(posCode: string | null): string[] {
  if (posCode && BY_POS[posCode]) return [posCode]
  const role = posCode ? findAccount(posCode)?.role : undefined
  return role && role !== 'sr' ? Object.keys(BY_POS) : [RETAILER_POS]
}

const PERIODS: Period[] = ['today', 'week', 'month']
const sum = (ns: number[]) => Math.round(ns.reduce((a, b) => a + b, 0) * 100) / 100

function combine(all: CommissionFigures[]): CommissionFigures {
  const merge = (period: Period): CommissionSummary => {
    const parts = all.map((f) => f.summary[period])
    const codes = (Object.keys(LABEL) as (keyof typeof LABEL)[]).filter((code) =>
      parts.some((p) => p.lines.some((l) => l.code === code)),
    )
    return summary(
      period,
      sum(parts.map((p) => p.paid)),
      sum(parts.map((p) => p.pending)),
      codes.map((code) => {
        const same = parts.flatMap((p) => p.lines.filter((l) => l.code === code))
        return line(code, sum(same.map((l) => l.count)), sum(same.map((l) => l.amount)))
      }),
    )
  }
  const [today, week, month] = PERIODS.map(merge)
  return {
    summary: { today, week, month },
    statement: all[0].statement.map(({ ref }, i) => ({
      earned: sum(all.map((f) => f.statement[i].earned)),
      paid: sum(all.map((f) => f.statement[i].paid)),
      // Each outlet was paid under its own number; they share the month's.
      ref: ref.slice(0, -2),
    })),
  }
}

const RECHARGE_RATE = 0.035
/** The running campaign; see `getCampaigns`. */
const TARUNNO_EXTRA = 20

/** What one sale earns: the outlet's own going rate, as its lines already pay. */
function commissionOn(posCode: string, sale: Sale): number {
  if (sale.kind === 'recharge') return sum([(sale.amount ?? 0) * RECHARGE_RATE])
  const line = BY_POS[posCode].summary.today.lines.find((l) => l.code === sale.kind)
  if (!line) return 0
  const extra = sale.kind === 'activation' && sale.productCode === 'TARUNNO'
  return sum([line.amount / line.count, extra ? TARUNNO_EXTRA : 0])
}

export const commissionSince = (posCode: string): number =>
  sum(soldSince(posCode).map((sale) => commissionOn(posCode, sale)))

/** The stated figures plus what was sold since the app was opened. */
function figuresOf(posCode: string): CommissionFigures {
  const stated = BY_POS[posCode]
  const sales = soldSince(posCode)
  if (sales.length === 0) return stated
  const earned = commissionSince(posCode)
  const grow = (s: CommissionSummary): CommissionSummary =>
    summary(
      s.period,
      s.paid,
      sum([s.pending, earned]),
      s.lines.map((l) => {
        const same = sales.filter((sale) => sale.kind === l.code)
        return {
          ...l,
          count: l.count + same.length,
          amount: sum([l.amount, ...same.map((sale) => commissionOn(posCode, sale))]),
        }
      }),
    )
  const { today, week, month } = stated.summary
  const [running, ...closed] = stated.statement
  return {
    summary: { today: grow(today), week: grow(week), month: grow(month) },
    statement: [{ ...running, earned: sum([running.earned, earned]) }, ...closed],
  }
}

export function commissionFiguresFor(posCode: string | null): CommissionFigures {
  const seen = outletsSeenBy(posCode).map(figuresOf)
  return seen.length === 1 ? seen[0] : combine(seen)
}
