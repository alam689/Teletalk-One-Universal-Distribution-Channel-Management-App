import { expect, it } from 'vitest'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import { statementLinesFor } from '../counter/counterMock'
import { duesFor, ledgerFor, OUTLET_POS } from '../counter/outletRecords'
import { settlementsFor, walletFor } from './moneyFigures'

it.each(OUTLET_POS)('%s: the wallet holds the home-screen balance and explains it', (pos) => {
  const home = DEMO_ACCOUNTS.find((a) => a.posCode === pos)?.session.stats.balance
  const { balance, creditLimit, entries } = walletFor(pos)
  expect(balance).toBe(home)
  expect(creditLimit).toBe(duesFor(pos).creditLimit)
  expect(entries[0].balanceAfter).toBe(balance)
  entries.slice(1).forEach((entry, i) => {
    expect(entry.at <= entries[i].at).toBe(true)
    expect(entry.balanceAfter + entries[i].amount).toBeCloseTo(entries[i].balanceAfter, 2)
  })
  expect(entries.every((e) => e.balanceAfter > 0)).toBe(true)

  const ledger = new Map(ledgerFor(pos).map((r) => [r.id, r.amount]))
  for (const sale of entries.filter((e) => e.kind === 'sale')) {
    expect(ledger.get(sale.reference ?? '')).toBe(-sale.amount)
  }
})

it.each(OUTLET_POS)('%s: settlements are the commission statement’s months', (pos) => {
  const rows = settlementsFor(pos)
  const lines = statementLinesFor(pos)
  expect(rows.map((r) => [r.period, r.commission, r.settledOn])).toEqual(
    lines.map((l) => [l.label, l.earned, l.paidOn]),
  )
  for (const row of rows) {
    expect(row.net).toBe(row.commission - row.deductions)
    expect(row.grossSales).toBeGreaterThan(row.commission)
  }
})

it('pays a month no earlier than it ends, and never in the future', () => {
  for (const line of statementLinesFor('20060794').filter((l) => l.paidOn)) {
    const paid = new Date(line.paidOn ?? '')
    const [year, month] = line.period.split('-').map(Number)
    expect(paid.getTime()).toBeGreaterThan(new Date(year, month, 0).getTime())
    expect(paid.getTime()).toBeLessThan(Date.now())
  }
})

it('shows those who oversee outlets every settlement, named', () => {
  const rows = settlementsFor('30070001')
  expect(rows).toHaveLength(OUTLET_POS.length * 4)
  expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
  expect(rows[0].period.en).toContain('Sim Trade Communication')
})
