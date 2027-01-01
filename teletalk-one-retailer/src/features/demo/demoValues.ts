import type { TransactionKind, FlowData } from '../activation/activationTypes'
import type { LedgerEntry } from '../counter/counterTypes'
import type { ReconcileLine } from '../ops/opsTypes'
import type { StepKind } from '../activation/flowSpec'
import type { SaleSpec } from '../recharge/saleSpec'

/**
 * Values to test every form with, one for each outcome the mocks can produce.
 *
 * The mocks decide by the last digits of an identifier, which is quick to test
 * with only if you know the digits. This is where they are written down, and
 * `demoValues.test.ts` runs each one against the real validators and mocks, so a
 * changed rule fails a test instead of leaving a button that lies.
 */

export interface DemoOption<T> {
  /** `demo.*` i18n key naming the outcome. */
  labelKey: string
  /** What to show on the chip. Omitted when it fills several fields. */
  value?: string
  /**
   * `ok` goes through. `fail` is refused here on the screen. `later` is
   * accepted here and refused by the server, so it shows up in the queue.
   */
  outcome: 'ok' | 'fail' | 'later'
  patch: T
}

export const DEMO_NID = '1990123456'
export const DEMO_DOB = '1994-03-17'
const DEMO_MSISDN = '01512345678'

const sim = (tail: string) => `89880151234567801${tail}`

function simOptions(kind: TransactionKind): DemoOption<Partial<FlowData>>[] {
  const productCode = kind === 'activation' ? 'AGNI' : ''
  const option = (
    labelKey: string,
    tail: string,
    outcome: 'ok' | 'later',
  ): DemoOption<Partial<FlowData>> => ({
    labelKey,
    value: sim(tail),
    outcome,
    patch: { simSerial: sim(tail), productCode },
  })
  const ok = option('demo.works', '25', 'ok')
  // Only an activation takes the SIM's own state into account.
  return kind === 'activation'
    ? [ok, option('demo.simActive', '00', 'later'), option('demo.simNoStock', '11', 'later')]
    : [ok]
}

function numberOptions(kind: TransactionKind): DemoOption<Partial<FlowData>>[] {
  // A port-in is the one flow whose number is still another operator's.
  const stem = kind === 'portIn' ? '017112233' : '015123456'
  const rest: Partial<FlowData> = {
    ...(kind === 'portIn' ? { donorOperator: 'grameenphone' } : null),
    ...(kind === 'replacement' ? { reasonCode: 'lost' } : null),
    ...(kind === 'planMigration' ? { productCode: 'TARUNNO' } : null),
  }
  const option = (
    labelKey: string,
    tail: string,
    outcome: 'ok' | 'later',
  ): DemoOption<Partial<FlowData>> => ({
    labelKey,
    value: stem + tail,
    outcome,
    patch: { msisdn: stem + tail, ...rest },
  })
  return [
    option('demo.works', '78', 'ok'),
    option('demo.notFound', '00', 'later'),
    option('demo.barred', '11', 'later'),
  ]
}

const nid = (
  labelKey: string,
  value: string,
  outcome: 'ok' | 'fail',
  dateOfBirth = DEMO_DOB,
): DemoOption<Partial<FlowData>> => ({
  labelKey,
  value: `${value} · ${dateOfBirth}`,
  outcome,
  patch: { nid: value, dateOfBirth, nidVerifiedAt: '' },
})

const IDENTITY = [
  nid('demo.works', DEMO_NID, 'ok'),
  nid('demo.nidNearLimit', '1990127777', 'ok'),
  nid('demo.nidDob', DEMO_NID, 'fail', '1990-01-01'),
  nid('demo.notFound', '1990120000', 'fail'),
  nid('demo.nidBlocked', '1990129999', 'fail'),
  nid('demo.nidLimit', '1990128888', 'fail'),
]

const ESAF: DemoOption<Partial<FlowData>>[] = [
  {
    labelKey: 'demo.fillForm',
    outcome: 'ok',
    // Consent is ticked because this stands in for a customer who agreed. The
    // form itself never pre-ticks it.
    patch: {
      nameBn: 'মোছাঃ রেহানা পারভীন',
      nameEn: 'Most. Rehana Parvin',
      fatherNameBn: 'মোঃ আব্দুল করিম',
      motherNameBn: 'মোছাঃ আনোয়ারা বেগম',
      gender: 'female',
      division: 'Rangpur',
      district: 'Nilphamari',
      upazila: 'Saidpur',
      postCode: '5310',
      addressLine: 'হোল্ডিং ১২, মুন্সিপাড়া, সৈয়দপুর',
      contactMsisdn: '01712345678',
      consentKyc: true,
    },
  },
]

function biometricOptions(kind: TransactionKind): DemoOption<Partial<FlowData>>[] {
  const option = (
    labelKey: string,
    reference: string,
    outcome: 'ok' | 'later',
  ): DemoOption<Partial<FlowData>> => ({
    labelKey,
    value: reference,
    outcome,
    patch: {
      biometric: { method: 'fingerprint', reference, capturedAt: new Date().toISOString() },
    },
  })
  const ok = option('demo.works', '20260845127', 'ok')
  return kind === 'activation'
    ? [ok, option('demo.fingerprint', '20260845100', 'later')]
    : [ok]
}

const recharge = (
  labelKey: string,
  amount: string,
  outcome: 'ok' | 'later',
): DemoOption<Partial<FlowData>> => ({
  labelKey,
  value: `৳ ${amount}`,
  outcome,
  patch: { rechargeWanted: true, rechargeAmount: amount },
})

/** For one step of one SIM flow. Empty where there is nothing to fill in. */
export function flowDemo(kind: TransactionKind, step: StepKind): DemoOption<Partial<FlowData>>[] {
  switch (step) {
    case 'sim':
      return simOptions(kind)
    case 'number':
      return numberOptions(kind)
    case 'identity':
      return IDENTITY
    case 'esaf':
      return ESAF
    case 'biometric':
      return biometricOptions(kind)
    case 'review':
      return kind === 'activation'
        ? [recharge('demo.works', '100', 'ok'), recharge('demo.lowBalance', '2000', 'later')]
        : []
    case 'done':
      return []
  }
}

export interface SaleDemo {
  msisdn: string
  amount: string
  productCode: string
}

export function saleDemo(spec: SaleSpec): DemoOption<SaleDemo>[] {
  const productCode = spec.product ? 'ROUTER4G' : ''
  // A product sells at its own price; anything else at a pack size all share.
  const amount = spec.product ? '2800' : '100'
  const option = (
    labelKey: string,
    msisdn: string,
    taka: string,
    outcome: 'ok' | 'later',
  ): DemoOption<SaleDemo> => ({
    labelKey,
    value: spec.requiresMsisdn ? `${msisdn} · ৳ ${taka}` : `৳ ${taka}`,
    outcome,
    patch: { msisdn: spec.requiresMsisdn ? msisdn : '', amount: taka, productCode },
  })

  const options = [option('demo.works', DEMO_MSISDN, amount, 'ok')]
  if (spec.requiresMsisdn) options.push(option('demo.notFound', '01512345600', amount, 'later'))
  // Only a free amount can go above what the float allows.
  if (!spec.product && spec.denominations.length === 0) {
    options.push(option('demo.lowBalance', DEMO_MSISDN, '2000', 'later'))
  }
  return options
}

const search = (
  labelKey: string,
  value: string,
  outcome: 'ok' | 'fail' = 'ok',
): DemoOption<string> => ({ labelKey, value, outcome, patch: value })

export const SEARCH_DEMO: DemoOption<string>[] = [
  search('demo.byNumber', DEMO_MSISDN),
  search('demo.byNid', '9876543210123'),
  search('demo.barred', '01555010101'),
  search('demo.noMatch', '01599999999'),
  search('demo.tooShort', '01512', 'fail'),
]

/** Taken from the list on screen: every account has its own transactions. */
export const ledgerDemo = (rows: LedgerEntry[]): DemoOption<string>[] => {
  const recharge = rows.find((r) => r.kind === 'recharge' && !r.local)
  return [
    ...(recharge
      ? [search('demo.byNumber', recharge.msisdn), search('demo.byReference', recharge.id)]
      : []),
    search('demo.noMatch', '01599999999'),
  ]
}

/** Digits to look for in the number pool. */
export const NUMBER_DEMO: DemoOption<string>[] = [
  search('demo.works', '7777'),
  search('demo.severalNumbers', '10'),
  search('demo.noMatch', '0000'),
  search('demo.tooShort', '7', 'fail'),
]

type Quantities = Record<string, string>

export const RETURN_DEMO: DemoOption<{ quantities: Quantities; reason: string }>[] = [
  {
    labelKey: 'demo.fillForm',
    outcome: 'ok',
    patch: { quantities: { AGNI: '5', SCRATCH100: '10' }, reason: 'damaged' },
  },
  {
    labelKey: 'demo.noReason',
    outcome: 'fail',
    patch: { quantities: { AGNI: '5' }, reason: '' },
  },
]

/** One count that agrees with the stock as it stands, and one that does not. */
export const countDemo = (lines: ReconcileLine[]): DemoOption<Quantities>[] => [
  {
    labelKey: 'demo.countMatches',
    outcome: 'ok',
    patch: Object.fromEntries(lines.map((l) => [l.productCode, String(l.system)])),
  },
  {
    labelKey: 'demo.countDiffers',
    outcome: 'ok',
    patch: Object.fromEntries(
      lines.slice(0, 3).map((l, i) => [l.productCode, String(Math.max(0, l.system + [-2, 0, 2][i]))]),
    ),
  },
]

export const REQUISITION_DEMO: DemoOption<{ quantities: Record<string, string>; note: string }>[] =
  [
    {
      labelKey: 'demo.fillForm',
      outcome: 'ok',
      patch: {
        quantities: { AGNI: '50', TARUNNO: '30' },
        note: 'ঈদের আগে বাড়তি সিম দরকার।',
      },
    },
  ]

export const COMPLAINT_DEMO: DemoOption<{
  category: string
  subject: string
  detail: string
  msisdn: string
}>[] = [
  {
    labelKey: 'demo.fillForm',
    outcome: 'ok',
    patch: {
      category: 'rechargeMissing',
      subject: 'রিচার্জ পৌঁছায়নি',
      detail: '৳১০০ রিচার্জ কেটেছে, কিন্তু গ্রাহক এখনো পাননি।',
      msisdn: DEMO_MSISDN,
    },
  },
]

export const PASSWORD_DEMO: DemoOption<string>[] = [
  { labelKey: 'demo.works', value: 'Tele@1234', outcome: 'ok', patch: 'Tele@1234' },
  // Five of these lock the demo account until the app restarts, as they should.
  { labelKey: 'demo.wrong', value: 'Wrong@123', outcome: 'fail', patch: 'Wrong@123' },
]

export const OTP_DEMO: DemoOption<string>[] = [
  { labelKey: 'demo.works', value: '123456', outcome: 'ok', patch: '123456' },
  { labelKey: 'demo.wrong', value: '000000', outcome: 'fail', patch: '000000' },
]
