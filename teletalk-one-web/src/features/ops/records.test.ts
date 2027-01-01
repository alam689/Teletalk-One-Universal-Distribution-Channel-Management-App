import { beforeEach, expect, it } from 'vitest'
import { __resetActivationMock, checkNid, sendMock } from '../activation/activationMock'
import { searchCustomers, stockNotice } from '../counter/counterMock'
import { notificationsFor } from '../counter/notificationFigures'
import { duesFor, recordCollection } from '../counter/outletRecords'
import type { OutboxEntry } from '../../lib/outbox'
import { __resetOpsMock, getCustomerProfile, handleOpsMutation } from './opsMock'

/** What one action changes on the customer and notification screens. */

const RETAILER = '20060794'

let n = 0
const entry = (path: string, body: object) =>
  ({ id: `record-${n++}`, path, body }) as OutboxEntry
const notices = (pos: string) => notificationsFor(pos, stockNotice(pos))
const pay = (from: string, amount: number) =>
  recordCollection({
    id: `C-${n++}`,
    from,
    by: '30020001',
    amount,
    at: new Date().toISOString(),
  })

beforeEach(() => {
  __resetActivationMock()
  __resetOpsMock()
})

it('finds a customer straight after the SIM is activated, with the first recharge', async () => {
  await sendMock(
    entry('/transactions', {
      kind: 'activation',
      posCode: RETAILER,
      simSerial: '8988015123456780125',
      productCode: 'TARUNNO',
      esaf: { name: { bn: 'করিম', en: 'Karim' }, nid: '1990123456' },
    }),
  )
  // Queued with the activation, so the number is not known yet.
  await sendMock(
    entry('/transactions/recharge', { posCode: RETAILER, amount: 100, channel: 'sell' }),
  )

  const [found] = await searchCustomers('1990123456')
  expect(found).toMatchObject({ name: { en: 'Karim' }, productName: { en: 'Tarunno' } })
  const profile = await getCustomerProfile(found.msisdn)
  expect(profile).toMatchObject({
    name: { en: 'Karim' },
    balance: 100,
    rechargeLast30Days: 100,
    planName: { en: 'Tarunno' },
  })
  expect(profile.sims.map((s) => s.msisdn)).toEqual([found.msisdn])
  expect(profile.recentTransactions.map((r) => r.kind)).toEqual(['recharge', 'activation'])
})

it('adds a recharge and a plan change to a customer already known', async () => {
  const msisdn = '01512345678'
  const before = await getCustomerProfile(msisdn)
  expect([before.balance, before.rechargeLast30Days]).toEqual([47.5, 640])

  await sendMock(
    entry('/transactions/recharge', {
      posCode: RETAILER,
      msisdn,
      amount: 200,
      channel: 'sell',
    }),
  )
  await sendMock(entry('/transactions', { kind: 'planMigration', msisdn, productCode: 'APON' }))
  const after = await getCustomerProfile(msisdn)
  expect([after.balance, after.rechargeLast30Days]).toEqual([247.5, 840])
  expect(after.planName.en).toBe('Apon')
  expect((await searchCustomers(msisdn))[0].productName.en).toBe('Apon')
  // A customer on record is shown as themselves.
  expect((await getCustomerProfile('01566778899')).name.en).toBe('Md. Saiful Islam')
})

it('counts a new SIM on its NID, and stops at the limit', async () => {
  const activate = (nid: string, simSerial: string) =>
    sendMock(
      entry('/transactions', {
        kind: 'activation',
        simSerial,
        productCode: 'AGNI',
        esaf: { name: { bn: 'করিম', en: 'Karim' }, nid },
      }),
    )
  const before = (await checkNid('1990123456', '')).simsOnNid
  await activate('1990123456', '8988015123456780125')
  expect((await checkNid('1990123456', '')).simsOnNid).toBe(before + 1)

  expect((await checkNid('1990127777', '')).simsOnNid).toBe(14)
  await activate('1990127777', '8988015123456780126')
  await expect(checkNid('1990127777', '')).rejects.toMatchObject({ detail: 'nidSimLimit' })
}, 15_000)

it('stops saying a SIM is low once there is more of it', async () => {
  const low = () =>
    notices(RETAILER)
      .filter((x) => x.title.en === 'SIM stock running low')
      .map((x) => x.body.en)
  expect(low()).toEqual(['Apon stock is down to 12. Raise a requisition.'])
  await handleOpsMutation(entry('/stock/reconcile', { counts: { APON: 20, TARUNNO: 9 } }))
  expect(low()).toEqual(['Tarunno stock is down to 9. Raise a requisition.'])
})

it('keeps every other notice’s identity when one goes', () => {
  const before = notices(RETAILER)
  pay(RETAILER, duesFor(RETAILER).total)
  const after = notices(RETAILER)
  const gone = before.filter((x) => !after.some((y) => y.id === x.id))
  expect(gone.map((x) => x.title.en)).toEqual(['Payment overdue'])
  for (const x of after) expect(before.find((y) => y.id === x.id)?.title).toEqual(x.title)
})
