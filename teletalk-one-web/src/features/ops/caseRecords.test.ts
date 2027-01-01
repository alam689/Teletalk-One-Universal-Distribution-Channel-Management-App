import { expect, it } from 'vitest'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import { commissionFiguresFor } from '../counter/commissionFigures'
import { stockNotice } from '../counter/counterMock'
import { notificationsFor } from '../counter/notificationFigures'
import { duesFor, nameOf, OUTLET_POS } from '../counter/outletRecords'
import { formatMoney } from '../../i18n/format'
import { COMPLAINT_SEEDS, REQUISITION_SEEDS } from './caseRecords'
import { complaintsFor, requisitionsFor } from './opsMock'

const DEALER = '30020001'
const ONLINE = '30110001'
const ZONAL = '30040001'
const own = (pos: string) => requisitionsFor(pos).filter((r) => r.outletPosCode === pos)

it('gives each outlet requisitions and complaints of its own', () => {
  for (const pos of OUTLET_POS) {
    expect(own(pos).length).toBeGreaterThan(1)
    expect(complaintsFor(pos)).toHaveLength(3)
    expect(complaintsFor(pos).some((c) => c.subject.includes(' · '))).toBe(false)
    const late = complaintsFor(pos).filter(
      (c) => c.status !== 'resolved' && Date.parse(c.slaDueOn) < Date.now(),
    )
    expect(late).toHaveLength(1)
  }
})

it('shows a dealer the outlets it supplies, and nobody else’s', () => {
  const seen = new Set(requisitionsFor(DEALER).map((r) => r.outletPosCode))
  expect([...seen].sort()).toEqual(['20060794', DEALER, '30120001'])
  expect(requisitionsFor(ONLINE)).toEqual(own(ONLINE))
})

it('shows those who oversee outlets everything, complaints named', () => {
  expect(requisitionsFor(ZONAL)).toHaveLength(REQUISITION_SEEDS.length)
  expect(complaintsFor(ZONAL)).toHaveLength(COMPLAINT_SEEDS.length)
  expect(complaintsFor(ZONAL)[0].subject).toContain(nameOf(COMPLAINT_SEEDS[0].posCode).bn)
})

it('keeps every record in order: raised, then answered, never in the future', () => {
  const now = Date.now()
  for (const r of requisitionsFor(ZONAL)) {
    const times = r.history.map((h) => Date.parse(h.at))
    expect([...times].sort((a, b) => a - b)).toEqual(times)
  }
  for (const c of complaintsFor(ZONAL)) {
    for (const u of c.updates) {
      expect(Date.parse(u.at)).toBeGreaterThan(Date.parse(c.raisedOn))
      expect(Date.parse(u.at)).toBeLessThan(now)
    }
  }
})

it('notifies each account with the figures its own screens show', () => {
  const ids = DEMO_ACCOUNTS.flatMap((a) => notificationsFor(a.posCode, stockNotice(a.posCode)).map((n) => n.id))
  expect(new Set(ids).size).toBe(ids.length)
  for (const pos of OUTLET_POS) {
    const text = notificationsFor(pos, stockNotice(pos))
      .map((n) => n.body.en)
      .join('\n')
    expect(text).toContain(formatMoney(commissionFiguresFor(pos).summary.week.paid, 'en'))
    expect(text).toContain(formatMoney(duesFor(pos).overdue, 'en'))
  }
  for (const { posCode, session } of DEMO_ACCOUNTS) {
    const notes = notificationsFor(posCode, stockNotice(posCode))
    expect(notes.every((n) => Date.parse(n.at) < Date.now())).toBe(true)
    const waiting = session.stats.pendingApprovals
    if (waiting === undefined || OUTLET_POS.includes(posCode)) continue
    expect(notes.some((n) => n.body.en.startsWith(`${waiting} approval`))).toBe(true)
  }
})
