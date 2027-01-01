import { beforeEach, expect, it } from 'vitest'
import { __resetActivationMock, mnpRequestsFor, sendMock } from '../activation/activationMock'
import { stockCountsFor } from '../counter/counterMock'
import { duesFor } from '../counter/outletRecords'
import type { OutboxEntry } from '../../lib/outbox'
import { liveFiguresFor } from './liveFigures'
import { walletFor } from './moneyFigures'
import { __resetOpsMock, handleOpsMutation, requisitionsFor } from './opsMock'

/** With nobody signed in, whoever acts is the retailer. */
const RETAILER = '20060794'
const DEALER = '30020001'

let n = 0
const entry = (path: string, body: object) => ({ id: `move-${n++}`, path, body }) as OutboxEntry
const ops = (path: string, body: object) => handleOpsMutation(entry(path, body))
const sell = (body: object) =>
  sendMock(entry('/transactions/recharge', { posCode: RETAILER, ...body }))
const held = (pos: string, code: string) =>
  stockCountsFor(pos, 'sim').get(code) ?? stockCountsFor(pos, 'product').get(code) ?? 0

beforeEach(() => {
  __resetActivationMock()
  __resetOpsMock()
})

it('takes a sold product off the shelf, and a plan from nowhere', async () => {
  await sell({
    msisdn: '01512345678',
    amount: 2800,
    channel: 'productSell',
    productCode: 'ROUTER4G',
  })
  expect(held(RETAILER, 'ROUTER4G')).toBe(7)
  expect(liveFiguresFor(RETAILER).balance).toBe(8931.04)

  await sell({
    msisdn: '01512345678',
    amount: 200,
    channel: 'productSell',
    productCode: 'TARUNNO',
  })
  expect(held(RETAILER, 'TARUNNO')).toBe(33)
})

it('sells only the scratch cards it has', async () => {
  await sell({ amount: 50, channel: 'scratchCard' })
  expect(held(RETAILER, 'SCRATCH50')).toBe(29)

  await expect(sell({ amount: 500, channel: 'scratchCard' })).rejects.toThrow()
  expect(liveFiguresFor(RETAILER).balance).toBe(11_681.04)
})

it('takes a return off the shelf, but not more than is there', async () => {
  const back = (quantity: number) =>
    ops('/stock/movements', {
      kind: 'return',
      reasonCode: 'damaged',
      lines: [{ productCode: 'APON', quantity }],
    })
  await back(5)
  expect(held(RETAILER, 'APON')).toBe(7)
  expect(liveFiguresFor(RETAILER).simStock).toBe(143)
  await expect(back(8)).rejects.toThrow()
  expect(held(RETAILER, 'APON')).toBe(7)
})

it('moves a transfer from one shelf to the other', async () => {
  const before = held(DEALER, 'AGNI')
  const send = (toPosCode: string) =>
    ops('/stock/movements', {
      kind: 'transfer',
      toPosCode,
      lines: [{ productCode: 'AGNI', quantity: 10 }],
    })
  await send(DEALER)
  expect([held(RETAILER, 'AGNI'), held(DEALER, 'AGNI')]).toEqual([52, before + 10])
  // Revenue assurance keeps no stock.
  await expect(send('30070001')).rejects.toThrow()
  expect(held(RETAILER, 'AGNI')).toBe(52)
})

it('makes the stock what was counted', async () => {
  const count = { AGNI: 60, SCRATCH100: 55 }
  await ops('/stock/reconcile', { counts: count })
  expect([held(RETAILER, 'AGNI'), held(RETAILER, 'SCRATCH100')]).toEqual([60, 55])
  // So counting again finds nothing wrong.
  expect(await ops('/stock/reconcile', { counts: count })).toMatchObject({
    variance: { AGNI: 0, SCRATCH100: 0 },
  })
})

it('hands a requisition over once, from the supplier to the outlet', async () => {
  const before = held(DEALER, 'AGNI')
  const act = (requisitionId: string, action: string) =>
    ops('/requisitions/actions', { requisitionId, action, actorPosCode: DEALER })

  await act('RQ-2026-0025', 'fulfil')
  expect([held(RETAILER, 'AGNI'), held(DEALER, 'AGNI')]).toEqual([122, before - 60])
  expect(requisitionsFor(RETAILER).find((r) => r.id === 'RQ-2026-0025')?.stage).toBe(
    'fulfilled',
  )

  await expect(act('RQ-2026-0025', 'fulfil')).rejects.toThrow()
  // Nor one nobody has approved.
  await expect(act('RQ-2026-0027', 'fulfil')).rejects.toThrow()
  expect(held(RETAILER, 'AGNI')).toBe(122)
})

it('settles the oldest due first and credits whoever collected', async () => {
  const collect = (fromPosCode: string, amount: number) =>
    ops('/wallet/collect', { fromPosCode, amount, method: 'cash' })
  const owed = duesFor('30120001')

  // The ৳1,500 that is 12 days late, then part of the invoice 1 day late.
  await collect('30120001', 2000)
  const now = duesFor('30120001')
  expect([now.total, now.overdue]).toEqual([owed.total - 2000, owed.overdue - 2000])
  expect(now.items.map((i) => i.amount)).toEqual([80_000, 31_500])
  expect(duesFor('30040001').total).toBe(
    ['20060794', '30020001', '30110001', '30120001'].reduce((t, p) => t + duesFor(p).total, 0),
  )
  await expect(collect('30120001', now.total + 1)).rejects.toThrow()
})

it('lists a port-out where its progress is followed', async () => {
  await sendMock(entry('/transactions', { kind: 'portOut', msisdn: '01512345678' }))
  expect(mnpRequestsFor(RETAILER)[0]).toMatchObject({
    direction: 'out',
    msisdn: '01512345678',
    status: 'submitted',
  })
  expect(mnpRequestsFor(DEALER).some((r) => r.msisdn === '01512345678')).toBe(false)
})

it('adds up in the wallet after a collection', async () => {
  await ops('/wallet/collect', { fromPosCode: '20060801', amount: 1000, method: 'cash' })
  const { balance } = walletFor(RETAILER)
  expect(balance).toBe(12_731.04)
  expect(balance).toBe(liveFiguresFor(RETAILER).balance)
})
