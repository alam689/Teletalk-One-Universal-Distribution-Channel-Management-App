import { expect, it } from 'vitest'
import type { OutboxEntry } from '../../lib/outbox'
import type { Capability } from '../auth/authTypes'
import { mnpRequestsFor } from '../activation/activationMock'
import { DEMO_ACCOUNTS, findAccount } from '../auth/demoAccounts'
import { CAPABILITIES_BY_ROLE } from '../auth/roles'
import { notificationsFor } from '../counter/notificationFigures'
import { duesFor, ledgerFor, nameOf, OUTLET_POS } from '../counter/outletRecords'
import { DESK_SPECS } from '../lifting/deskSpec'
import {
  getInventory,
  requestsFor,
  getSrRoute,
  handleLiftingMutation,
} from '../lifting/liftingMock'
import { queueFor } from '../lifting/liftingStates'
import { handleOpsMutation, requisitionsFor } from '../ops/opsMock'

const entry = (path: string, body: unknown) =>
  ({ id: `test-${path}`, path, body }) as OutboxEntry

it('counts on the home screen what is waiting at the account’s own desks', async () => {
  for (const { posCode, role, session } of DEMO_ACCOUNTS) {
    if (session.stats.pendingApprovals === undefined) continue
    const can = (c: Capability) => CAPABILITIES_BY_ROLE[role].includes(c)
    const raised = requisitionsFor(posCode).filter(
      (r) => r.stage === 'raised' && r.outletPosCode !== posCode,
    ).length
    const waiting = DESK_SPECS.filter((d) => !d.ownLedger && can(d.capability))
      .map((d) => queueFor(requestsFor(posCode), d.stage, can, posCode).length)
      .reduce((a, b) => a + b, can('requisition.approve') ? raised : 0)
    expect([posCode, session.stats.pendingApprovals]).toEqual([posCode, waiting])
  }
})

it('names whoever raised it on a new requisition and a new demand', async () => {
  const actorPosCode = '30110001'
  const quantities = { AGNI: 50 }
  await handleOpsMutation(entry('/requisitions', { actorPosCode, quantities }))
  await handleLiftingMutation(
    entry('/lifting/requests', {
      actorPosCode,
      actorName: nameOf(actorPosCode),
      actorRole: 'onlineDealer',
      quantities,
    }),
  )
  expect(requisitionsFor(actorPosCode)[0].outletName).toEqual(nameOf(actorPosCode))
  expect(requestsFor(actorPosCode)[0]).toMatchObject({
    dealerPosCode: actorPosCode,
    dealerName: nameOf(actorPosCode),
  })
})

it('has the sales rep’s route owe what the retailer’s dues screen says', async () => {
  const stop = (await getSrRoute()).stops.find((s) => s.posCode === '20060794')
  expect(stop?.outstanding).toBe(duesFor('20060794').total)
})

it('warns of the warehouse lines that really are below reorder level', async () => {
  const warehouses = { zonal: '30040001', central: '30090001' } as const
  for (const scope of ['zonal', 'central'] as const) {
    const low = (await getInventory(scope)).lines.filter(
      (l) => l.onHand - l.allocated < l.reorderLevel,
    )
    const names = low.map((l) => l.productName.en).join(' and ')
    const texts = notificationsFor(warehouses[scope], undefined).map((n) => n.body.en)
    expect(texts).toContain(`${names} are below their reorder level.`)
  }
})

it('stocks each warehouse with the SIMs its staff see on their home screen', async () => {
  const sims = (pos: string) => findAccount(pos)?.session.stats.simStock
  for (const [scope, staff] of [
    ['zonal', ['30040001', '30060001']],
    ['central', ['30090001', '30100001']],
  ] as const) {
    const lines = (await getInventory(scope)).lines.filter(
      (l) => l.productCode !== 'SCRATCH100',
    )
    const total = lines.reduce((sum, l) => sum + l.onHand, 0)
    for (const pos of staff) expect(sims(pos)).toBe(total)
  }
})

it('gives every dealer demand of its own, invoiced for what its dues say', () => {
  for (const pos of ['30020001', '30110001', '30120001']) {
    const own = requestsFor(pos)
    expect(own.length).toBeGreaterThan(1)
    expect(own.every((r) => r.dealerPosCode === pos)).toBe(true)
  }
  const value = new Map(requestsFor(null).map((r) => [r.invoiceNumber, r.value]))
  const invoices = ['30020001', '30110001']
    .flatMap((pos) => duesFor(pos).items)
    .filter((i) => i.id.startsWith('ERP-'))
  expect(invoices).toHaveLength(4)
  for (const { id, amount } of invoices) expect(value.get(id)).toBe(amount)
})

it('tracks the port-ins each outlet has waiting', () => {
  expect(mnpRequestsFor('20060794')).toHaveLength(4)
  const all = mnpRequestsFor('30100001')
  for (const pos of OUTLET_POS) {
    const waiting = ledgerFor(pos).filter((r) => r.kind === 'portIn' && r.state === 'pending')
    for (const { id } of waiting) {
      expect(all.find((r) => r.id === id)?.note?.en).toContain(nameOf(pos).en)
    }
  }
})
