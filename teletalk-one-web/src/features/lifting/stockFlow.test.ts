import { expect, it } from 'vitest'
import type { OutboxEntry } from '../../lib/outbox'
import {
  getFieldVisits,
  getGeofences,
  getPosmAudits,
  getProvisions,
  getRetailers,
  handleChannelMutation,
} from '../channel/channelMock'
import { stockCountsFor, stockNotice } from '../counter/counterMock'
import { notificationsFor } from '../counter/notificationFigures'
import { duesFor, recordSale } from '../counter/outletRecords'
import { liveFiguresFor } from '../ops/liveFigures'
import { walletFor } from '../ops/moneyFigures'
import { handleOpsMutation } from '../ops/opsMock'
import { getInventory, getSrRoute, handleLiftingMutation, requestsFor } from './liftingMock'

const DEALER = '30020001'
const SR = '30010001'
const ZONAL = '30040001'

let n = 0
const entry = (path: string, body: object) => ({ id: `flow-${n++}`, path, body }) as OutboxEntry
const agni = (pos: string) => stockCountsFor(pos, 'sim').get('AGNI') ?? 0
const sims = (pos: string) => liveFiguresFor(pos).simStock ?? 0
const act = (requestId: string, action: string, actorPosCode: string, extra = {}) =>
  handleLiftingMutation(
    entry('/lifting/actions', { requestId, action, actorPosCode, ...extra }),
  )
const signIn = (pos: string) => sessionStorage.setItem('teletalk.mock.pos', pos)

it('adds a consignment to the dealer when it is received', async () => {
  const request = requestsFor(DEALER).find((r) => r.stage === 'dispatched')!
  const before = [agni(DEALER), sims(DEALER)]
  await act(request.id, 'confirmReceipt', DEALER)
  expect([agni(DEALER), sims(DEALER)]).toEqual(before.map((v) => v + 1000))
})

it('takes a consignment out of the warehouse when it is dispatched', async () => {
  const request = requestsFor(DEALER).find((r) => r.stage === 'assured')!
  const before = [sims(ZONAL), sims('30060001'), sims(DEALER)]
  await act(request.id, 'dispatch', '30050001', { challanNumber: 'CHL-2026-0900' })
  // 200 Apon and 400 Bornomala; the dealer has not had them yet.
  expect([sims(ZONAL), sims('30060001'), sims(DEALER)]).toEqual([
    before[0] - 600,
    before[1] - 600,
    before[2],
  ])
  const { movements } = await getInventory('zonal')
  expect(movements[0]).toMatchObject({ reference: 'CHL-2026-0900', direction: 'out' })
})

it('moves an allocation from the dealer to the rep, within what is held', async () => {
  signIn(DEALER)
  const give = (quantity: number) =>
    handleLiftingMutation(
      entry('/sr/allocations', { srPosCode: SR, quantities: { AGNI: quantity } }),
    )
  const before = [agni(DEALER), sims(SR)]
  await give(100)
  expect([agni(DEALER), sims(SR)]).toEqual([before[0] - 100, before[1] + 100])
  await expect(give(before[0])).rejects.toThrow()
})

it('puts what a dealer collects in the dealer’s wallet and off the outlet’s dues', async () => {
  signIn(DEALER)
  const before = { balance: walletFor(DEALER).balance, owed: duesFor('20060794').total }
  await handleOpsMutation(
    entry('/wallet/collect', { fromPosCode: '20060794', amount: 1000, method: 'cash' }),
  )
  const wallet = walletFor(DEALER)
  expect(wallet.balance).toBe(before.balance + 1000)
  expect(wallet.entries[0]).toMatchObject({
    kind: 'collection',
    amount: 1000,
    balanceAfter: wallet.balance,
  })
  expect(liveFiguresFor(DEALER).balance).toBe(wallet.balance)
  expect(duesFor('20060794').total).toBe(before.owed - 1000)
})

const promised = async (code: string, scope: 'zonal' | 'central' = 'zonal') =>
  (await getInventory(scope)).lines.find((l) => l.productCode === code)?.allocated ?? 0
const at = (stage: string) => requestsFor(DEALER).find((r) => r.stage === stage)!

it('keeps stock back from approval until it is sent', async () => {
  const before = await promised('TARUNNO')
  const request = at('recommended')
  await act(request.id, 'approve', ZONAL, {
    approvedQuantities: { BORNOMALA: 300, TARUNNO: 150 },
  })
  expect(await promised('TARUNNO')).toBe(before + 150)
  await act(request.id, 'return', '30030001')
  expect(await promised('TARUNNO')).toBe(before)
})

it('releases what was promised when it is dispatched, from the warehouse that sent it', async () => {
  const before = [await promised('APON'), await promised('APON', 'central')]
  await act(at('assured').id, 'dispatch', '30090001', { challanNumber: 'CHL-2026-0901' })
  expect([await promised('APON'), await promised('APON', 'central')]).toEqual([
    before[0],
    before[1] - 200,
  ])
})

it('adds an invoice to the dealer’s dues, not yet late', async () => {
  const before = duesFor(DEALER)
  const request = at('depositVerified')
  await act(request.id, 'invoice', '30050001', { invoiceNumber: 'ERP-INV-2026-3400' })
  const now = duesFor(DEALER)
  expect([now.total, now.overdue]).toEqual([before.total + request.value, before.overdue])
  expect(now.items[0]).toMatchObject({
    id: 'ERP-INV-2026-3400',
    amount: request.value,
    what: { en: 'ERP invoice — Tarunno 600' },
  })
})

it('marks a shop visited on the route once the visit is logged', async () => {
  const stop = async () => (await getSrRoute()).stops.find((s) => s.posCode === '20060801')
  expect((await stop())?.status).toBe('pending')
  await handleChannelMutation(
    entry('/field-visits', { posCode: '20060801', purpose: 'routine', note: '' }),
  )
  expect((await stop())?.status).toBe('visited')
})

it('lists each retailer with the SIMs it holds now', async () => {
  const held = async (pos: string) =>
    (await getRetailers()).find((r) => r.posCode === pos)?.simStock
  expect([await held('20060794'), await held('20060801')]).toEqual([148, 36])
  signIn(DEALER)
  for (const toPosCode of ['20060794', '20060801']) {
    await handleOpsMutation(
      entry('/stock/movements', {
        kind: 'transfer',
        toPosCode,
        lines: [{ productCode: 'AGNI', quantity: 10 }],
      }),
    )
  }
  expect([await held('20060794'), await held('20060801')]).toEqual([158, 46])
}, 10_000)

it('names a warehouse line as low once it is', async () => {
  const text = () =>
    notificationsFor(ZONAL, stockNotice(ZONAL))
      .map((n) => n.body.en)
      .join()
  expect(text()).toContain('Bornomala and Apon are below')
  signIn(ZONAL)
  await handleOpsMutation(
    entry('/stock/movements', {
      kind: 'transfer',
      toPosCode: DEALER,
      lines: [{ productCode: 'AGNI', quantity: 20_000 }],
    }),
  )
  expect(text()).toContain('Agni, Bornomala and Apon are below')
})

it('tells each desk about an order only while it is there', async () => {
  const about = (pos: string) =>
    notificationsFor(pos, stockNotice(pos))
      .map((n) => n.body.en)
      .join()
  expect(about('30030001')).toContain('LR-2026-0103')
  await act('LR-2026-0103', 'verifyDeposit', '30030001')
  expect(about('30030001')).not.toContain('LR-2026-0103')
  expect(about('30050001')).toContain('The deposit for LR-2026-0103 is verified')

  await act('LR-2026-0103', 'invoice', '30050001', { invoiceNumber: 'ERP-INV-2026-3401' })
  expect(about('30050001')).not.toContain('LR-2026-0103')
  expect(about('30070001')).toContain('ERP-INV-2026-3401 is waiting')

  expect(about('30070001')).toContain('ERP-INV-2026-3341 is waiting')
  await act('LR-2026-0105', 'assure', '30070001')
  expect(about('30070001')).not.toContain('ERP-INV-2026-3341')
}, 10_000)

it('gives each new retailer its own code, and can visit, audit and fence it', async () => {
  const onboard = async (n: number) =>
    (await handleChannelMutation(
      entry('/retailers', {
        nameBn: `দোকান ${n}`,
        nameEn: `Shop ${n}`,
        ownerNameBn: `মালিক ${n}`,
        ownerNameEn: `Owner ${n}`,
        territory: 'Mirpur',
      }),
    )) as { posCode: string }
  const [a, b] = [await onboard(1), await onboard(2)]
  expect(a.posCode).toMatch(/^\d{8}$/)
  expect(b.posCode).not.toBe(a.posCode)
  await handleChannelMutation(
    entry('/retailers/provision', {
      posCode: a.posCode,
      bvsId: 'BVS-1',
      bvsEnabled: true,
      dmsEnabled: true,
    }),
  )
  const set = (await getProvisions()).filter((p) => p.bvsId === 'BVS-1')
  expect(set.map((p) => p.posCode)).toEqual([a.posCode])

  const place = { lat: 23.8, lng: 90.37 }
  for (const posCode of [a.posCode, '20060833']) {
    await handleChannelMutation(entry('/geofences', { posCode, ...place, radiusMetres: 200 }))
    await handleChannelMutation(
      entry('/field-visits', {
        posCode,
        purpose: 'routine',
        location: { ...place, accuracy: 9 },
      }),
    )
    await handleChannelMutation(entry('/posm', { posCode, present: ['poster'] }))
    expect((await getFieldVisits())[0]).toMatchObject({ posCode, distanceMetres: 0 })
    expect((await getPosmAudits())[0].posCode).toBe(posCode)
    expect((await getGeofences()).filter((f) => f.posCode === posCode)).toHaveLength(1)
  }
  await expect(
    handleChannelMutation(entry('/field-visits', { posCode: '29999999', purpose: 'routine' })),
  ).rejects.toMatchObject({ detail: 'outletNotFound' })
}, 30_000)

it('shows a retailer active as of its last sale', async () => {
  const shown = async (pos: string) =>
    (await getRetailers()).find((r) => r.posCode === pos)?.lastActiveOn
  const [other, before] = [await shown('20060801'), await shown('20060794')]
  const at = new Date().toISOString()
  recordSale('20060794', {
    id: 'S-1',
    kind: 'recharge',
    msisdn: '01512345678',
    amount: 50,
    at,
    state: 'settled',
  })
  expect(before).not.toBe(at)
  expect(await shown('20060794')).toBe(at)
  expect(await shown('20060801')).toBe(other)
})
