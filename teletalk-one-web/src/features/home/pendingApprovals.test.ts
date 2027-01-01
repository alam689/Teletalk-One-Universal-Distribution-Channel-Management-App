import { expect, it } from 'vitest'
import type { OutboxEntry } from '../../lib/outbox'
import type { Capability } from '../auth/authTypes'
import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import { CAPABILITIES_BY_ROLE } from '../auth/roles'
import { duesFor, nameOf } from '../counter/outletRecords'
import { DESK_SPECS } from '../lifting/deskSpec'
import { getRequests, getSrRoute, handleLiftingMutation } from '../lifting/liftingMock'
import { queueFor } from '../lifting/liftingStates'
import { getRequisitions, handleOpsMutation } from '../ops/opsMock'

const entry = (path: string, body: unknown) =>
  ({ id: `test-${path}`, path, body }) as OutboxEntry

it('counts on the home screen what is waiting at the account’s own desks', async () => {
  const [requests, requisitions] = await Promise.all([getRequests(), getRequisitions()])
  const raised = requisitions.filter((r) => r.stage === 'raised').length

  for (const { posCode, role, session } of DEMO_ACCOUNTS) {
    if (session.stats.pendingApprovals === undefined) continue
    const can = (c: Capability) => CAPABILITIES_BY_ROLE[role].includes(c)
    const waiting = DESK_SPECS.filter((d) => !d.ownLedger && can(d.capability))
      .map((d) => queueFor(requests, d.stage, can, posCode).length)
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
  expect((await getRequisitions())[0].outletName).toEqual(nameOf(actorPosCode))
  expect((await getRequests())[0]).toMatchObject({
    dealerPosCode: actorPosCode,
    dealerName: nameOf(actorPosCode),
  })
})

it('has the sales rep’s route owe what the retailer’s dues screen says', async () => {
  const stop = (await getSrRoute()).stops.find((s) => s.posCode === '20060794')
  expect(stop?.outstanding).toBe(duesFor('20060794').total)
})
