import { expect, it } from 'vitest'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import {
  salesFiguresFor,
  serialRange,
  stockFiguresFor,
  targetFiguresFor,
} from './outletFigures'

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)
const SIMS = [62, 41, 33, 12]

it('stocks every account with what its home screen says', () => {
  for (const { posCode, session } of DEMO_ACCOUNTS) {
    const stock = stockFiguresFor(posCode, 'sim', SIMS)
    expect(stock.total).toBe(session.stats.simStock ?? 148)
    expect(sum(stock.counts)).toBe(stock.total)
    expect(stock.total).toBeGreaterThan(stock.lowThreshold)
  }
  expect(stockFiguresFor('20060794', 'sim', SIMS).counts).toEqual(SIMS)
})

it('numbers a box so its range holds exactly its count', () => {
  const { firstSerial, lastSerial } = serialRange(3, 12)
  expect(firstSerial).toHaveLength(19)
  expect(BigInt(lastSerial) - BigInt(firstSerial)).toBe(BigInt(11))
})

it('sells what commission is paid on, day by day, and counts it to the target', () => {
  for (const { posCode } of DEMO_ACCOUNTS) {
    for (const period of ['today', 'week'] as const) {
      const sales = salesFiguresFor(posCode, period)
      expect(sum(sales.points.map((p) => p.activations))).toBe(sales.activations)
      expect(sum(sales.points.map((p) => p.rechargeAmount))).toBe(sales.rechargeAmount)
    }
    const month = salesFiguresFor(posCode, 'month')
    expect(month.points).toHaveLength(14)
    expect(month.points.every((p) => p.activations >= 0)).toBe(true)
    expect(month.rechargeAmount).toBeGreaterThan(month.commission)
    const target = targetFiguresFor(posCode)
    expect(target.activation.achieved).toBe(month.activations)
    expect(target.recharge.achieved).toBe(month.rechargeAmount)
  }
})
