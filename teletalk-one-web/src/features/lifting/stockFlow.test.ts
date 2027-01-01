import { expect, it } from 'vitest'
import type { OutboxEntry } from '../../lib/outbox'
import { stockCountsFor } from '../counter/counterMock'
import { duesFor } from '../counter/outletRecords'
import { liveFiguresFor } from '../ops/liveFigures'
import { walletFor } from '../ops/moneyFigures'
import { handleOpsMutation } from '../ops/opsMock'
import { getInventory, handleLiftingMutation, requestsFor } from './liftingMock'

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
