import { checkNid, PRODUCTS, SALE_PRODUCTS, sendMock, __resetActivationMock } from '../activation/activationMock'
import { EMPTY_FLOW_DATA, type FlowData } from '../activation/activationTypes'
import {
  validateBiometric,
  validateEsaf,
  validateExistingNumber,
  validateIdentity,
  validateRecharge,
  validateSimSelection,
} from '../activation/esafValidation'
import { FLOW_SPECS } from '../activation/flowSpec'
import { searchCustomers } from '../counter/counterMock'
import { COMPLAINT_CATEGORIES } from '../ops/opsMock'
import { SALE_SPECS } from '../recharge/saleSpec'
import en from '../../i18n/locales/en.json'
import type { OutboxEntry } from '../../lib/outbox'
import {
  COMPLAINT_DEMO,
  DEMO_DOB,
  DEMO_NID,
  flowDemo,
  OTP_DEMO,
  PASSWORD_DEMO,
  REQUISITION_DEMO,
  saleDemo,
  SEARCH_DEMO,
} from './demoValues'

/** Every demo value does what its label says, against the real rules. */

jest.setTimeout(30_000)
beforeEach(() => __resetActivationMock())

let n = 0
const send = (path: string, body: unknown) =>
  sendMock({ id: `demo-${n++}`, path, body } as unknown as OutboxEntry)

/** Resolves to true when the server takes it, false when it refuses. */
const accepted = (work: Promise<unknown>) =>
  work.then(
    () => true,
    () => false,
  )

const with_ = (patch: Partial<FlowData>): FlowData => ({ ...EMPTY_FLOW_DATA, ...patch })

describe.each(FLOW_SPECS)('$id', (spec) => {
  it('has demo data for every step you type into', () => {
    for (const step of spec.steps) {
      const typed = step !== 'done' && (step !== 'review' || spec.recharge)
      expect([step, flowDemo(spec.kind, step).length > 0]).toEqual([step, typed])
    }
  })

  it('passes the form, and fares with the server as labelled', async () => {
    await Promise.all(
      spec.steps.flatMap((step) =>
        flowDemo(spec.kind, step).map(async (option) => {
          const data = with_(option.patch)
          const at = `${step} ${option.labelKey}`

          if (step === 'identity') {
            expect([at, validateIdentity(data)]).toEqual([at, {}])
            const ok = await accepted(checkNid(data.nid, data.dateOfBirth))
            expect([at, ok]).toEqual([at, option.outcome === 'ok'])
            return
          }
          if (step === 'esaf') {
            const whole = { ...data, nid: DEMO_NID, dateOfBirth: DEMO_DOB }
            expect([at, validateEsaf(whole)]).toEqual([at, {}])
            return
          }

          const errors =
            step === 'sim'
              ? validateSimSelection(data, spec.kind === 'activation')
              : step === 'number'
                ? validateExistingNumber(data, {
                    teletalkOnly: spec.teletalkOnly,
                    requireProduct: spec.kind === 'planMigration',
                    requireReason: spec.kind === 'replacement',
                    requireDonor: spec.kind === 'portIn',
                  })
                : step === 'biometric'
                  ? validateBiometric(data)
                  : validateRecharge(data)
          expect([at, errors]).toEqual([at, {}])

          const ok = await accepted(
            step === 'review'
              ? send('/transactions/recharge', { amount: Number(data.rechargeAmount) })
              : send('/transactions', {
                  kind: spec.kind,
                  simSerial: data.simSerial,
                  msisdn: data.msisdn,
                  donorOperator: data.donorOperator || 'robi',
                  biometric: data.biometric,
                }),
          )
          expect([at, ok]).toEqual([at, option.outcome === 'ok'])
        }),
      ),
    )
  })
})

it.each(SALE_SPECS)('sale: $id', async (spec) => {
  for (const { patch, outcome } of saleDemo(spec)) {
    const amount = Number(patch.amount)
    if (spec.denominations.length > 0) expect(spec.denominations).toContain(amount)
    if (spec.product) {
      expect(SALE_PRODUCTS.find((p) => p.code === patch.productCode)?.price).toBe(amount)
    }
    const msisdn = patch.msisdn || undefined
    const { channel } = spec
    const { productCode } = patch
    const sale = { msisdn, amount, channel, productCode }
    const ok = await accepted(send('/transactions/recharge', sale))
    expect(ok).toBe(outcome === 'ok')
  }
})

it('customer search', async () => {
  const found = await Promise.all(
    SEARCH_DEMO.map(({ patch }) =>
      searchCustomers(patch).then(
        (rows) => rows.map((r) => r.status),
        () => 'refused',
      ),
    ),
  )
  expect(found).toEqual([['active'], ['active'], ['barred'], [], 'refused'])
})

it('requisition and complaint name things that exist', () => {
  for (const code of Object.keys(REQUISITION_DEMO[0]!.patch.quantities)) {
    expect(PRODUCTS.map((p) => p.code)).toContain(code)
  }
  expect(COMPLAINT_CATEGORIES.map((c) => c.code)).toContain(COMPLAINT_DEMO[0]!.patch.category)
})

it('has wording for every label', () => {
  const labels = [
    ...FLOW_SPECS.flatMap((s) => s.steps.flatMap((step) => flowDemo(s.kind, step))),
    ...SALE_SPECS.flatMap(saleDemo),
    ...SEARCH_DEMO,
    ...REQUISITION_DEMO,
    ...COMPLAINT_DEMO,
    ...PASSWORD_DEMO,
    ...OTP_DEMO,
  ].map((o) => o.labelKey.replace('demo.', ''))
  expect(labels.filter((key) => !(key in en.demo))).toEqual([])
})
