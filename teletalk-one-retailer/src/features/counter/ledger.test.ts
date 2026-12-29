import type { LedgerEntry } from './counterTypes'
import { dayError, dayOf, inRange, searchLedger, spanRange } from './ledger'

const row = (id: string, msisdn: string, at = new Date()): LedgerEntry =>
  ({ id, msisdn, kind: 'recharge', state: 'settled', at: at.toISOString() }) as LedgerEntry

const ids = (rows: LedgerEntry[]) => rows.map((r) => r.id)

describe('searchLedger', () => {
  const rows = [row('RCH20268839', '01512345678'), row('ab12-cd34', '01598765432')]

  it.each([
    ['', ['RCH20268839', 'ab12-cd34']],
    ['01512345678', ['RCH20268839']],
    ['+8801512345678', ['RCH20268839']],
    ['8801512345678', ['RCH20268839']],
    ['০১৫১২৩৪৫৬৭৮', ['RCH20268839']],
    ['5678', ['RCH20268839']],
    ['rch2026', ['RCH20268839']],
    ['AB12-CD34', ['ab12-cd34']],
    ['01700000000', []],
  ])('%s', (query, expected) => expect(ids(searchLedger(rows, query))).toEqual(expected))
})

describe('dates', () => {
  // Just after midnight in Dhaka is still yesterday in UTC.
  const now = new Date(2026, 2, 1, 0, 30)

  it('uses the day on the phone, and crosses a month end', () => {
    expect(dayOf(now)).toBe('2026-03-01')
    expect(spanRange('today', {}, now)).toMatchObject({ from: '2026-03-01' })
    expect(spanRange('week', {}, now)).toMatchObject({ from: '2026-02-23' })
    expect(spanRange('any', {}, now)).toEqual({})
  })

  it.each([
    ['', null],
    ['2026-02-28', null],
    ['2024-02-29', null],
    ['2026-02-30', 'error.dateInvalid'],
    ['2026-13-01', 'error.dateInvalid'],
    ['28-02-2026', 'error.dateInvalid'],
  ])('dayError(%s)', (day, expected) => expect(dayError(day)).toBe(expected))

  it('includes both ends', () => {
    const rows = [27, 28, 29].map((d) => row(`d${d}`, '015', new Date(2026, 0, d, 23, 59)))
    expect(ids(inRange(rows, { from: '2026-01-28', to: '2026-01-29' }))).toEqual(['d28', 'd29'])
    expect(ids(inRange(rows, { to: '2026-01-27' }))).toEqual(['d27'])
    expect(ids(inRange(rows, {}))).toHaveLength(3)
  })
})
