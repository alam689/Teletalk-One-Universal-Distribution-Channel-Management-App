import { expect, it } from 'vitest'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import { commissionFiguresFor } from './commissionFigures'

const accounts = Object.values(DEMO_ACCOUNTS).map((a) => a.session)
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

it('gives every account the home-screen commission its own figures itemise', () => {
  const shown = accounts.filter((a) => a.stats.commissionToday !== undefined)
  expect(shown.length).toBeGreaterThan(0)
  for (const a of shown) {
    expect([a.posCode, commissionFiguresFor(a.posCode).summary.today.total]).toEqual([
      a.posCode,
      a.stats.commissionToday,
    ])
  }
})

it('adds up: lines to the total, and the month to the statement', () => {
  for (const a of accounts) {
    const { summary, statement } = commissionFiguresFor(a.posCode)
    for (const s of Object.values(summary)) {
      expect(sum(s.lines.map((l) => l.amount))).toBeCloseTo(s.total, 2)
    }
    expect(statement[0]).toMatchObject({
      earned: summary.month.total,
      paid: summary.month.paid,
    })
  }
})
