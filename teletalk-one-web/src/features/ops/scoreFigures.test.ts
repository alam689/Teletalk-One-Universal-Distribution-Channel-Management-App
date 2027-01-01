import { expect, it } from 'vitest'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import { commissionFiguresFor, outletsSeenBy } from '../counter/commissionFigures'
import { campaignFiguresFor, salesFiguresFor, targetFiguresFor } from '../counter/outletFigures'
import { OUTLET_POS } from '../counter/outletRecords'
import { performanceFor, subsidyFor } from './scoreFigures'

const OVERSEER = '30040001'
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

it('scores each account on its own target, and ranks only single outlets', () => {
  for (const { posCode } of DEMO_ACCOUNTS) {
    const { scores, overall, rank } = performanceFor(posCode)
    const { target, achieved } = targetFiguresFor(posCode).activation
    expect(scores[0].score).toBe(Math.round((achieved / target) * 100))
    expect(scores.every((s) => s.score > 0 && s.score <= 100)).toBe(true)
    expect(overall).toBe(Math.round(sum(scores.map((s) => s.score)) / scores.length))
    expect(rank === undefined).toBe(outletsSeenBy(posCode).length > 1)
  }
  const overalls = OUTLET_POS.map((pos) => performanceFor(pos).overall)
  expect(new Set(overalls).size).toBe(OUTLET_POS.length)
})

it('dates the scorecard this month', () => {
  expect(performanceFor('30020001').period.en).toContain(String(new Date().getFullYear()))
})

it('pays subsidy on the account’s own activations', () => {
  const totals = OUTLET_POS.map((pos) => subsidyFor(pos).total)
  expect(subsidyFor('20060794').total).toBe(3560)
  expect(new Set(totals).size).toBe(OUTLET_POS.length)
  expect(subsidyFor(OVERSEER).total).toBe(sum(totals))
})

it('counts campaign progress out of the month’s sales', () => {
  for (const { posCode } of DEMO_ACCOUNTS) {
    const { tarunno, recharge } = campaignFiguresFor(posCode)
    const month = salesFiguresFor(posCode, 'month')
    expect(recharge.achieved).toBe(month.rechargeAmount)
    expect(tarunno.achieved).toBeLessThan(month.activations)
  }
  expect(campaignFiguresFor('20060794').tarunno).toMatchObject({ target: 60, achieved: 41 })
})

it('shows those who oversee outlets the sum of them', () => {
  expect([...outletsSeenBy(OVERSEER)].sort()).toEqual(OUTLET_POS)
  for (const period of ['today', 'week', 'month'] as const) {
    const all = OUTLET_POS.map((pos) => commissionFiguresFor(pos).summary[period].total)
    expect(commissionFiguresFor(OVERSEER).summary[period].total).toBeCloseTo(sum(all), 2)
  }
  const targets = OUTLET_POS.map((pos) => targetFiguresFor(pos).recharge.target)
  expect(targetFiguresFor(OVERSEER).recharge.target).toBe(sum(targets))
})
