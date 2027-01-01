import { expect, it } from 'vitest'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import { duesFor, ledgerFor } from './outletRecords'

const OUTLETS = ['20060794', '30020001', '30110001', '30120001']
const OVERSEERS = DEMO_ACCOUNTS.map((a) => a.posCode).filter((p) => !OUTLETS.includes(p))

it('gives each outlet dues within its own credit limit', () => {
  const totals = OUTLETS.map((pos) => {
    const dues = duesFor(pos)
    expect(dues.total).toBe(dues.items.reduce((a, i) => a + i.amount, 0))
    expect(dues.overdue).toBeLessThan(dues.total)
    expect(dues.total).toBeLessThan(dues.creditLimit ?? 0)
    return dues.total
  })
  expect(new Set(totals).size).toBe(OUTLETS.length)
})

it('shows an overseer every outlet’s dues, named, with no credit limit', () => {
  const all = OUTLETS.reduce((total, pos) => total + duesFor(pos).total, 0)
  for (const pos of OVERSEERS) {
    const dues = duesFor(pos)
    expect(dues.total).toBe(all)
    expect(dues.creditLimit).toBeUndefined()
    expect(dues.items.some((i) => i.what.en.startsWith('Sim Trade Communication · '))).toBe(
      true,
    )
  }
})

it('shares no transaction between outlets, and shows an overseer all of them', () => {
  const ids = OUTLETS.flatMap((pos) => ledgerFor(pos).map((r) => r.id))
  expect(new Set(ids).size).toBe(ids.length)
  for (const pos of OVERSEERS) {
    expect(
      ledgerFor(pos)
        .map((r) => r.id)
        .sort(),
    ).toEqual([...ids].sort())
  }
})
