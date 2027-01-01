import { findAccount } from '../auth/demoAccounts'
import { commissionFiguresFor, outletsSeenBy } from './commissionFigures'
import { soldSince, type Sale } from './outletRecords'
import type { Campaign, Period, SalesPoint, StockType, TargetLine } from './counterTypes'

/**
 * Mock stock, sales and targets, per demo account.
 *
 * Derived rather than typed out: stock adds up to the `simStock` on the
 * account's home screen, and sales are the counts its commission is paid on.
 * Those who oversee outlets read all of their sales and targets added together.
 * An account that states no stock reads the retailer's.
 */

/** Splits a whole number by weight, so the parts always add back up to it. */
export function share(total: number, weights: number[]): number[] {
  const all = weights.reduce((a, b) => a + b, 0)
  let given = 0
  let seen = 0
  return weights.map((weight) => {
    seen += weight
    const part = Math.round((total * seen) / all) - given
    given += part
    return part
  })
}

/* -------------------------------- stock --------------------------------- */

const RETAILER_SIMS = 148

/** `counts` follow the order of the retailer's batches, given as `retailer`. */
export function stockFiguresFor(
  posCode: string | null,
  type: StockType,
  retailer: number[],
): { total: number; lowThreshold: number; counts: number[] } {
  const sims = (posCode && findAccount(posCode)?.session.stats.simStock) || RETAILER_SIMS
  const scale = sims / RETAILER_SIMS
  const own = retailer.reduce((a, b) => a + b, 0)
  const total = type === 'sim' ? sims : Math.round(own * scale)
  return {
    total,
    lowThreshold: Math.round((type === 'sim' ? 50 : 30) * scale),
    counts: share(total, retailer),
  }
}

/** A box's first and last serial. Each box has its own prefix, so none overlap. */
export function serialRange(
  batch: number,
  count: number,
): { firstSerial: string; lastSerial: string } {
  const serial = (n: number) => `898801${5 + batch}1234${String(n).padStart(8, '0')}`
  return { firstSerial: serial(56_780_001), lastSerial: serial(56_780_000 + count) }
}

/* --------------------------- sales and targets --------------------------- */

const AVERAGE_RECHARGE = 130
/** A flat line would hide which days the outlet actually sold on. */
const SHAPE = [7, 4, 9, 12, 6, 3, 11, 8, 5, 10]

const sold = (posCode: string | null, period: Period, code: string): number =>
  commissionFiguresFor(posCode).summary[period].lines.find((l) => l.code === code)?.count ?? 0

const since = (posCode: string | null): Sale[] => outletsSeenBy(posCode).flatMap(soldSince)

/** Recharges at the average, except today's new ones, whose amount is known. */
const rechargeValue = (posCode: string | null, count: number): number =>
  since(posCode)
    .filter((sale) => sale.kind === 'recharge')
    .reduce(
      (total, sale) => total + (sale.amount ?? 0) - AVERAGE_RECHARGE,
      count * AVERAGE_RECHARGE,
    )

/** Thirty days ending today. The last one is "today" and the last seven "week". */
function daily(posCode: string | null, code: string): number[] {
  const [today, week, month] = (['today', 'week', 'month'] as const).map((p) =>
    sold(posCode, p, code),
  )
  const weights = (days: number) =>
    Array.from({ length: days }, (_, i) => SHAPE[i % SHAPE.length])
  return [...share(month - week, weights(23)), ...share(week - today, weights(6)), today]
}

export function salesFiguresFor(posCode: string | null, period: Period) {
  const activations = daily(posCode, 'activation')
  const recharges = daily(posCode, 'recharge')
  // A month is charted as its last fortnight; the totals cover all of it.
  const days = { today: 1, week: 7, month: 14 }[period]
  const points: Omit<SalesPoint, 'day'>[] = activations.slice(-days).map((count, i) => {
    const recharged = recharges.slice(-days)[i]
    return {
      activations: count,
      rechargeAmount:
        i === days - 1 ? rechargeValue(posCode, recharged) : recharged * AVERAGE_RECHARGE,
    }
  })
  return {
    activations: sold(posCode, period, 'activation'),
    recharges: sold(posCode, period, 'recharge'),
    rechargeAmount: rechargeValue(posCode, sold(posCode, period, 'recharge')),
    commission: commissionFiguresFor(posCode).summary[period].total,
    points,
  }
}

type Targets = Record<'activation' | 'recharge' | 'productSell', number>

const TARGET_BY_POS: Record<string, Targets> = {
  '20060794': { activation: 150, recharge: 120_000, productSell: 40 },
  '30020001': { activation: 1800, recharge: 1_300_000, productSell: 250 },
  '30110001': { activation: 200, recharge: 250_000, productSell: 25 },
  '30120001': { activation: 480, recharge: 350_000, productSell: 50 },
}

/** Adds up one figure over every outlet the account sees. */
const overOutlets = (posCode: string | null, figure: (pos: string) => number): number =>
  outletsSeenBy(posCode).reduce((total, pos) => total + figure(pos), 0)

export function targetFiguresFor(
  posCode: string | null,
): Record<keyof Targets, Pick<TargetLine, 'target' | 'achieved'>> {
  const target = (code: keyof Targets) =>
    overOutlets(posCode, (pos) => TARGET_BY_POS[pos][code])
  return {
    activation: {
      target: target('activation'),
      achieved: sold(posCode, 'month', 'activation'),
    },
    recharge: {
      target: target('recharge'),
      achieved: rechargeValue(posCode, sold(posCode, 'month', 'recharge')),
    },
    productSell: {
      target: target('productSell'),
      achieved: sold(posCode, 'month', 'productSell'),
    },
  }
}

/* ------------------------------- campaigns ------------------------------- */

const TARUNNO_BONUS = 20
const RECHARGE_GOAL: Record<string, number> = {
  '20060794': 100_000,
  '30020001': 1_200_000,
  '30110001': 250_000,
  '30120001': 350_000,
}

/** Campaign progress, out of the same sales the other reports count. */
export function campaignFiguresFor(
  posCode: string | null,
): Record<'tarunno' | 'recharge', NonNullable<Campaign['progress']>> {
  const { activation, recharge } = targetFiguresFor(posCode)
  const tarunno = Math.round(activation.target * 0.4)
  const activated = since(posCode).filter((sale) => sale.kind === 'activation')
  const activatedTarunno = activated.filter((sale) => sale.productCode === 'TARUNNO')
  const goal = overOutlets(posCode, (pos) => RECHARGE_GOAL[pos])
  return {
    tarunno: {
      target: tarunno,
      achieved:
        Math.round((activation.achieved - activated.length) * 0.31) + activatedTarunno.length,
      rewardAmount: tarunno * TARUNNO_BONUS,
    },
    recharge: {
      target: goal,
      achieved: recharge.achieved,
      rewardAmount: goal * 0.025,
    },
  }
}
