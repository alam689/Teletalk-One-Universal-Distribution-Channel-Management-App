import { ApiError } from '../../lib/http'
import type { OutboxEntry } from '../../lib/outbox'
import { signedInPos } from '../auth/authMock'
import { findAccount } from '../auth/demoAccounts'
import { formatQuantity } from '../../i18n/format'
import { latestVisitTo } from '../channel/channelMock'
import { heldBy, takeStock } from '../counter/counterMock'
import { __resetOrderNotices, orderMoved } from '../counter/orderNotices'
import {
  __resetPromises,
  KEEPER,
  levelsOf,
  promiseStock,
  type WarehouseScope,
} from '../counter/warehouseFigures'
import { duesFor, nameOf, OUTLET_POS, paidSince, recordInvoice } from '../counter/outletRecords'
import {
  CENTRAL_STORE,
  movesOf,
  moveStock,
  shelfOf,
} from '../counter/stockMoves'
import { forwardTransition, requestValue } from './liftingStates'
import type {
  Inventory,
  InventoryScope,
  LiftingActionRequest,
  LiftingEvent,
  LiftingLine,
  LiftingRequest,
  NewLiftingRequest,
  NewSrAllocation,
  SrAllocation,
  SrAllocationLine,
  SrRoute,
} from './liftingTypes'

/**
 * In-repo mock of the lifting service — DMS demand, the approval chain, ERP
 * invoicing and the challan.
 *
 * **Two things this mock does that the real service MUST do differently**, and
 * they are written here so they cannot be forgotten at integration time:
 *
 *  1. `getRequests` keeps one dealer's demand from another, but gives every
 *     other role everything. The real endpoint MUST return only the requests
 *     the session's role, zone and territory cover, and the client filtering
 *     the list is presentation, not access control.
 *  2. The actor travels in the request body. The real service MUST take the
 *     actor from the access token and ignore any actor in the body. An
 *     approval chain where the client names the approver is not an approval
 *     chain.
 */

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

const daysAgo = (n: number, hour = 11, minute = 5): string => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(hour, minute, 0, 0)
  // Nothing in the demo has happened later than now.
  return (n === 0 && d.getTime() > Date.now() ? new Date() : d).toISOString()
}

export interface LiftingProduct {
  code: string
  name: { bn: string; en: string }
  unitPrice: number
  /** Sold in packs of this size; demand is a multiple of it. */
  packSize: number
}

export const LIFTING_PRODUCTS: LiftingProduct[] = [
  { code: 'AGNI', name: { bn: 'অগ্নি', en: 'Agni' }, unitPrice: 160, packSize: 50 },
  { code: 'BORNOMALA', name: { bn: 'বর্ণমালা', en: 'Bornomala' }, unitPrice: 120, packSize: 50 },
  { code: 'TARUNNO', name: { bn: 'তারুণ্য', en: 'Tarunno' }, unitPrice: 160, packSize: 50 },
  { code: 'APON', name: { bn: 'আপন', en: 'Apon' }, unitPrice: 200, packSize: 25 },
  {
    code: 'SCRATCH100',
    name: { bn: 'স্ক্র্যাচকার্ড ১০০', en: 'Scratch card ৳100' },
    unitPrice: 96,
    packSize: 100,
  },
]

/** Names come from the account, so a desk and its home screen cannot disagree. */
const accountOf = (posCode: string) => {
  const account = findAccount(posCode)
  if (!account) throw new ApiError('notFound', 404, 'outletNotFound')
  return account.session
}

const raisedBy = (
  posCode: string,
): Pick<LiftingRequest, 'dealerPosCode' | 'dealerName' | 'zone' | 'territory'> => {
  const { name, zone, territory } = accountOf(posCode)
  return { dealerPosCode: posCode, dealerName: name, zone, territory }
}

const actor = (
  posCode: string,
): Pick<LiftingEvent, 'actorPosCode' | 'actorName' | 'actorRole'> => {
  const { ownerName, role } = accountOf(posCode)
  return { actorPosCode: posCode, actorName: ownerName, actorRole: role }
}

const DEALER_ACTOR = actor('30020001')
const FO_ACTOR = actor('30030001')
const ZONAL_ACTOR = actor('30040001')
const INVOICE_ACTOR = actor('30050001')
const FNA_ACTOR = actor('30070001')

function lines(spec: [string, number, number?][]): LiftingLine[] {
  return spec.map(([code, requested, approved]) => {
    const product = LIFTING_PRODUCTS.find((p) => p.code === code)
    if (!product) throw new Error(`unknown product ${code}`)
    return {
      productCode: product.code,
      productName: product.name,
      requested,
      approved,
      unitPrice: product.unitPrice,
    }
  })
}

let sequence = 100

function makeRequest(
  stage: LiftingRequest['stage'],
  raisedDaysAgo: number,
  requestLines: LiftingLine[],
  history: LiftingEvent[],
  extra: Partial<LiftingRequest> = {},
): LiftingRequest {
  const base: LiftingRequest = {
    id: `LR-2026-${String(sequence++).padStart(4, '0')}`,
    stage,
    ...raisedBy('30020001'),
    raisedOn: daysAgo(raisedDaysAgo),
    lines: requestLines,
    value: 0,
    history,
    ...extra,
  }
  return { ...base, value: requestValue(base) }
}

/** The desks a request has passed, a day apart. */
function passed(posCode: string, raised: number, steps: LiftingEvent['action'][]): LiftingEvent[] {
  const desk: Partial<Record<LiftingEvent['action'], ReturnType<typeof actor>>> = {
    recommend: FO_ACTOR,
    approve: ZONAL_ACTOR,
    verifyDeposit: FO_ACTOR,
    invoice: INVOICE_ACTOR,
    assure: FNA_ACTOR,
    dispatch: INVOICE_ACTOR,
  }
  return steps.map((action, i) => ({
    at: daysAgo(raised - i),
    action,
    ...(desk[action] ?? actor(posCode)),
  }))
}

const TO_APPROVED: LiftingEvent['action'][] = ['create', 'recommend', 'approve']
const TO_DISPATCHED: LiftingEvent['action'][] = [
  ...TO_APPROVED,
  'attachDeposit',
  'verifyDeposit',
  'invoice',
  'assure',
  'dispatch',
]

/**
 * The other dealers' demand. Each has one waiting on its own deposit slip and
 * nothing at a staff desk. The online dealer's two invoices are the ones on its
 * dues screen, same number and same value.
 */
function seedOtherDealers(): LiftingRequest[] {
  const online = '30110001'
  const sub = '30120001'
  return [
    makeRequest('approved', 3, lines([['AGNI', 300, 250]]), passed(online, 3, TO_APPROVED), {
      ...raisedBy(online),
      id: 'LR-2026-0099',
    }),
    makeRequest(
      'dispatched',
      10,
      lines([['APON', 600, 600]]),
      passed(online, 10, TO_DISPATCHED),
      {
        ...raisedBy(online),
        id: 'LR-2026-0095',
        invoiceNumber: 'ERP-INV-2026-3347',
        challanNumber: 'CHL-2026-0886',
      },
    ),
    makeRequest(
      'closed',
      24,
      lines([['BORNOMALA', 300, 300]]),
      passed(online, 24, [...TO_DISPATCHED, 'confirmReceipt']),
      {
        ...raisedBy(online),
        id: 'LR-2026-0088',
        invoiceNumber: 'ERP-INV-2026-3305',
        challanNumber: 'CHL-2026-0859',
      },
    ),
    makeRequest('approved', 4, lines([['TARUNNO', 200, 200]]), passed(sub, 4, TO_APPROVED), {
      ...raisedBy(sub),
      id: 'LR-2026-0098',
    }),
    makeRequest(
      'closed',
      27,
      lines([['AGNI', 250, 250]]),
      passed(sub, 27, [...TO_DISPATCHED, 'confirmReceipt']),
      {
        ...raisedBy(sub),
        id: 'LR-2026-0085',
        invoiceNumber: 'ERP-INV-2026-3281',
        challanNumber: 'CHL-2026-0851',
      },
    ),
  ]
}

/**
 * One request sitting at each desk, so every demo account has something in its
 * queue and the whole chain is walkable in one sitting.
 */
function seed(): LiftingRequest[] {
  sequence = 100
  return [
    makeRequest('requested', 1, lines([['AGNI', 500], ['APON', 100]]), [
      { at: daysAgo(1), action: 'create', ...DEALER_ACTOR, note: 'সাপ্তাহিক চাহিদা' },
    ]),
    makeRequest('recommended', 2, lines([['BORNOMALA', 300], ['TARUNNO', 200]]), [
      { at: daysAgo(2), action: 'create', ...DEALER_ACTOR },
      { at: daysAgo(2, 15), action: 'recommend', ...FO_ACTOR, note: 'স্টক যাচাই করা হয়েছে' },
    ]),
    makeRequest('approved', 3, lines([['AGNI', 400, 300]]), [
      { at: daysAgo(3), action: 'create', ...DEALER_ACTOR },
      { at: daysAgo(3, 14), action: 'recommend', ...FO_ACTOR },
      {
        at: daysAgo(2, 10),
        action: 'approve',
        ...ZONAL_ACTOR,
        note: 'কেন্দ্রীয় স্টক অনুযায়ী ৩০০ অনুমোদন',
      },
    ]),
    makeRequest(
      'depositRaised',
      5,
      lines([['SCRATCH100', 1000, 1000]]),
      [
        { at: daysAgo(5), action: 'create', ...DEALER_ACTOR },
        { at: daysAgo(5, 13), action: 'recommend', ...FO_ACTOR },
        { at: daysAgo(4, 11), action: 'approve', ...ZONAL_ACTOR },
        { at: daysAgo(4, 16), action: 'attachDeposit', ...DEALER_ACTOR },
      ],
      {
        deposit: {
          bankName: 'Sonali Bank',
          branch: 'Mirpur-10',
          slipNumber: '4471290',
          depositedOn: daysAgo(4),
          amount: 96_000,
        },
      },
    ),
    makeRequest(
      'depositVerified',
      7,
      lines([['TARUNNO', 600, 600]]),
      [
        { at: daysAgo(7), action: 'create', ...DEALER_ACTOR },
        { at: daysAgo(7, 12), action: 'recommend', ...FO_ACTOR },
        { at: daysAgo(6, 10), action: 'approve', ...ZONAL_ACTOR },
        { at: daysAgo(6, 15), action: 'attachDeposit', ...DEALER_ACTOR },
        { at: daysAgo(5, 11), action: 'verifyDeposit', ...FO_ACTOR, note: 'ব্যাংক স্টেটমেন্টে মিলেছে' },
      ],
      {
        deposit: {
          bankName: 'Janata Bank',
          branch: 'Kazipara',
          slipNumber: '8830145',
          depositedOn: daysAgo(6),
          amount: 96_000,
        },
      },
    ),
    makeRequest(
      'invoiced',
      9,
      lines([['AGNI', 800, 800]]),
      [
        { at: daysAgo(9), action: 'create', ...DEALER_ACTOR },
        { at: daysAgo(9, 12), action: 'recommend', ...FO_ACTOR },
        { at: daysAgo(8, 10), action: 'approve', ...ZONAL_ACTOR },
        { at: daysAgo(8, 14), action: 'attachDeposit', ...DEALER_ACTOR },
        { at: daysAgo(7, 11), action: 'verifyDeposit', ...FO_ACTOR },
        { at: daysAgo(7, 16), action: 'invoice', ...INVOICE_ACTOR },
      ],
      { invoiceNumber: 'ERP-INV-2026-3341' },
    ),
    makeRequest(
      'assured',
      12,
      lines([['APON', 200, 200], ['BORNOMALA', 400, 400]]),
      [
        { at: daysAgo(12), action: 'create', ...DEALER_ACTOR },
        { at: daysAgo(12, 12), action: 'recommend', ...FO_ACTOR },
        { at: daysAgo(11, 10), action: 'approve', ...ZONAL_ACTOR },
        { at: daysAgo(11, 15), action: 'attachDeposit', ...DEALER_ACTOR },
        { at: daysAgo(10, 11), action: 'verifyDeposit', ...FO_ACTOR },
        { at: daysAgo(10, 15), action: 'invoice', ...INVOICE_ACTOR },
        { at: daysAgo(9, 12), action: 'assure', ...FNA_ACTOR, note: 'জমা ও ইনভয়েস মিলেছে' },
      ],
      { invoiceNumber: 'ERP-INV-2026-3298' },
    ),
    makeRequest(
      'dispatched',
      16,
      lines([['AGNI', 1000, 1000]]),
      [
        { at: daysAgo(16), action: 'create', ...DEALER_ACTOR },
        { at: daysAgo(15, 12), action: 'recommend', ...FO_ACTOR },
        { at: daysAgo(15, 15), action: 'approve', ...ZONAL_ACTOR },
        { at: daysAgo(14, 10), action: 'attachDeposit', ...DEALER_ACTOR },
        { at: daysAgo(14, 14), action: 'verifyDeposit', ...FO_ACTOR },
        { at: daysAgo(13, 11), action: 'invoice', ...INVOICE_ACTOR },
        { at: daysAgo(13, 16), action: 'assure', ...FNA_ACTOR },
        { at: daysAgo(12, 9), action: 'dispatch', ...INVOICE_ACTOR },
      ],
      { invoiceNumber: 'ERP-INV-2026-3120', challanNumber: 'CHL-2026-0881' },
    ),
    makeRequest(
      'returned',
      4,
      lines([['SCRATCH100', 5000]]),
      [
        { at: daysAgo(4), action: 'create', ...DEALER_ACTOR },
        {
          at: daysAgo(3, 16),
          action: 'return',
          ...FO_ACTOR,
          note: 'গত মাসের স্টক এখনো শেষ হয়নি। পরিমাণ কমিয়ে আবার দিন।',
        },
      ],
    ),
  ]
}

const seedAll = (): LiftingRequest[] => [...seed(), ...seedOtherDealers()]

let requests: LiftingRequest[] = seedAll()

/** A dealer gets its own demand; every other desk gets all of it. */
export const requestsFor = (posCode: string | null): LiftingRequest[] =>
  posCode && OUTLET_POS.includes(posCode)
    ? requests.filter((r) => r.dealerPosCode === posCode)
    : requests

export async function getRequests(): Promise<LiftingRequest[]> {
  await delay(650)
  return requestsFor(signedInPos())
}

/* ---------------------------- queued mutations ---------------------------- */

const settled = new Map<string, LiftingRequest | SrAllocation>()

interface ActorPayload {
  actorPosCode: string
  actorName: { bn: string; en: string }
  actorRole: string
}

/** Approved and not yet sent: the warehouse is keeping stock back for these. */
const PROMISED: LiftingRequest['stage'][] = [
  'approved',
  'depositRaised',
  'depositVerified',
  'invoiced',
  'assured',
]

/** Where a request approved since the app was opened has its stock kept. */
const keptAt = new Map<string, WarehouseScope>()

const goodsOf = (request: LiftingRequest) =>
  request.lines.map((line) => ({
    productCode: line.productCode,
    quantity: line.approved ?? line.requested,
  }))

/** Goods leave the warehouse with the challan and arrive when the dealer signs. */
function shift(
  from: LiftingRequest,
  to: LiftingRequest,
  { action, actorPosCode }: LiftingActionRequest & ActorPayload,
) {
  const goods = goodsOf(to)
  const reference = to.challanNumber ?? to.id
  const warehouse: WarehouseScope =
    action === 'dispatch' && shelfOf(actorPosCode) === CENTRAL_STORE ? 'central' : 'zonal'
  if (action === 'dispatch') takeStock(KEEPER[warehouse], goods, reference)
  if (action === 'confirmReceipt') moveStock(to.dealerPosCode, goods, reference)
  if (action === 'invoice') {
    const named = (lang: 'bn' | 'en') =>
      to.lines
        .map((l) => `${l.productName[lang]} ${formatQuantity(l.approved ?? l.requested, lang)}`)
        .join(', ')
    recordInvoice(to.dealerPosCode, {
      id: to.invoiceNumber ?? to.id,
      what: { bn: `ইআরপি ইনভয়েস — ${named('bn')}`, en: `ERP invoice — ${named('en')}` },
      amount: to.value,
    })
  }

  const wasKept = PROMISED.includes(from.stage)
  if (!wasKept && PROMISED.includes(to.stage)) {
    keptAt.set(to.id, warehouse)
    promiseStock(warehouse, goods)
  } else if (wasKept && !PROMISED.includes(to.stage)) {
    promiseStock(
      keptAt.get(to.id) ?? warehouse,
      goodsOf(from).map((line) => ({ ...line, quantity: -line.quantity })),
    )
  }
}

function apply(body: LiftingActionRequest & ActorPayload): LiftingRequest {
  const index = requests.findIndex((r) => r.id === body.requestId)
  if (index === -1) throw new ApiError('notFound', 404, 'requestNotFound')
  const current = requests[index]

  const event: LiftingEvent = {
    at: new Date().toISOString(),
    action: body.action,
    actorPosCode: body.actorPosCode,
    actorName: body.actorName,
    actorRole: body.actorRole,
    note: body.note,
  }

  let next: LiftingRequest
  if (body.action === 'return') {
    next = { ...current, stage: 'returned', history: [...current.history, event] }
  } else if (body.action === 'reject') {
    next = { ...current, stage: 'rejected', history: [...current.history, event] }
  } else {
    const transition = forwardTransition(current.stage)
    // The client is one release behind, or two desks acted at once. Either
    // way the request has moved and this action no longer applies.
    if (!transition || transition.action !== body.action) {
      throw new ApiError('conflict', 409, 'stageMoved')
    }
    const withLines =
      body.approvedQuantities === undefined
        ? current.lines
        : current.lines.map((line) => ({
            ...line,
            approved: body.approvedQuantities?.[line.productCode] ?? line.requested,
          }))
    next = {
      ...current,
      stage: transition.to,
      lines: withLines,
      deposit: body.deposit ?? current.deposit,
      invoiceNumber: body.invoiceNumber ?? current.invoiceNumber,
      challanNumber: body.challanNumber ?? current.challanNumber,
      history: [...current.history, event],
    }
    next.value = requestValue(next)
  }
  shift(current, next, body)
  orderMoved({ ...next, at: event.at })

  requests = requests.map((r) => (r.id === next.id ? next : r))
  return next
}

function create(body: NewLiftingRequest & ActorPayload): LiftingRequest {
  const requestLines: LiftingLine[] = Object.entries(body.quantities)
    .filter(([, quantity]) => quantity > 0)
    .map(([code, quantity]) => {
      const product = LIFTING_PRODUCTS.find((p) => p.code === code)
      if (!product) throw new ApiError('conflict', 409, 'productUnknown')
      return {
        productCode: product.code,
        productName: product.name,
        requested: quantity,
        unitPrice: product.unitPrice,
      }
    })

  if (requestLines.length === 0) throw new ApiError('conflict', 409, 'demandEmpty')

  const created = makeRequest('requested', 0, requestLines, [
    {
      at: new Date().toISOString(),
      action: 'create',
      actorPosCode: body.actorPosCode,
      actorName: body.actorName,
      actorRole: body.actorRole,
      note: body.note,
    },
  ], raisedBy(body.actorPosCode))
  requests = [created, ...requests]
  return created
}

/**
 * The outbox transport for lifting mutations. Replays a settled response for a
 * repeated idempotency key rather than acting twice — an approval applied
 * twice would advance the chain two desks.
 */
export async function handleLiftingMutation(entry: OutboxEntry): Promise<unknown> {
  const replay = settled.get(entry.id)
  if (replay) return replay

  await delay(800)
  let result: LiftingRequest | SrAllocation
  if (entry.path === '/lifting/requests') {
    result = create(entry.body as NewLiftingRequest & ActorPayload)
  } else if (entry.path === '/sr/allocations') {
    result = allocate(entry.body as NewSrAllocation)
  } else {
    result = apply(entry.body as LiftingActionRequest & ActorPayload)
  }

  settled.set(entry.id, result)
  return result
}

/* ------------------------------- inventory ------------------------------- */

function inventoryLines(scope: InventoryScope): Inventory['lines'] {
  const onHand = heldBy(KEEPER[scope])
  return levelsOf(scope).map((level) => {
    const product = LIFTING_PRODUCTS.find((p) => p.code === level.productCode)
    if (!product) throw new Error(`unknown product ${level.productCode}`)
    return { ...level, productName: product.name, onHand: onHand.get(level.productCode) ?? 0 }
  })
}

export async function getInventory(scope: InventoryScope): Promise<Inventory> {
  await delay(600)
  const central = scope === 'central'
  return {
    scope,
    location: central
      ? { bn: 'কেন্দ্রীয় গুদাম, ঢাকা', en: 'Central warehouse, Dhaka' }
      : { bn: 'ঢাকা জোনাল গুদাম', en: 'Dhaka zonal warehouse' },
    lines: inventoryLines(scope),
    movements: [
      ...movesOf(KEEPER[scope]).map(({ quantity, ...move }) => ({
        ...move,
        quantity: Math.abs(quantity),
        direction: quantity < 0 ? ('out' as const) : ('in' as const),
      })),
      { at: daysAgo(0, 10), reference: 'CHL-2026-0881', productCode: 'AGNI', quantity: 1000, direction: 'out' },
      { at: daysAgo(1, 9), reference: 'ERP-INV-2026-3298', productCode: 'APON', quantity: 200, direction: 'out' },
      { at: daysAgo(2, 15), reference: 'GRN-2026-0442', productCode: 'TARUNNO', quantity: 5000, direction: 'in' },
      { at: daysAgo(4, 11), reference: 'CHL-2026-0870', productCode: 'BORNOMALA', quantity: 400, direction: 'out' },
      { at: daysAgo(6, 14), reference: 'GRN-2026-0431', productCode: 'SCRATCH100', quantity: 30_000, direction: 'in' },
    ],
  }
}

/* ---------------------------------- SR ----------------------------------- */

/** A visit logged on the field-visit page counts on the route. */
function withVisit(stop: SrRoute['stops'][number]): SrRoute['stops'][number] {
  const visited = latestVisitTo(stop.posCode)
  if (!visited || (stop.lastVisitedOn && visited <= stop.lastVisitedOn)) return stop
  const today = new Date(visited).toDateString() === new Date().toDateString()
  return { ...stop, lastVisitedOn: visited, status: today ? 'visited' : stop.status }
}

export async function getSrRoute(): Promise<SrRoute> {
  await delay(550)
  const route: SrRoute = {
    srPosCode: '30010001',
    srName: accountOf('30010001').ownerName,
    date: new Date().toISOString(),
    stops: [
      {
        posCode: '20060794',
        name: nameOf('20060794'),
        address: { bn: 'মিরপুর-১০, ঢাকা', en: 'Mirpur-10, Dhaka' },
        status: 'visited',
        lastVisitedOn: daysAgo(0, 9, 40),
        outstanding: duesFor('20060794').total,
      },
      {
        posCode: '20060801',
        name: { bn: 'হাসান টেলিকম', en: 'Hasan Telecom' },
        address: { bn: 'কাজীপাড়া, ঢাকা', en: 'Kazipara, Dhaka' },
        status: 'pending',
        lastVisitedOn: daysAgo(6, 11),
        outstanding: Math.max(0, 4_250 - paidSince('20060801')),
      },
      {
        posCode: '20060812',
        name: { bn: 'নিউ স্টার মোবাইল', en: 'New Star Mobile' },
        address: { bn: 'শেওড়াপাড়া, ঢাকা', en: 'Shewrapara, Dhaka' },
        status: 'pending',
        lastVisitedOn: daysAgo(9, 15),
        outstanding: 0,
      },
      {
        posCode: '20060820',
        name: { bn: 'রূপা টেলিকম', en: 'Rupa Telecom' },
        address: { bn: 'পল্লবী, ঢাকা', en: 'Pallabi, Dhaka' },
        status: 'skipped',
        lastVisitedOn: daysAgo(14, 12),
        outstanding: Math.max(0, 1_100 - paidSince('20060820')),
      },
    ],
  }
  return { ...route, stops: route.stops.map(withVisit) }
}

let allocationSequence = 40

function allocate(body: NewSrAllocation): SrAllocation {
  const lines: SrAllocationLine[] = Object.entries(body.quantities)
    .filter(([, quantity]) => quantity > 0)
    .map(([code, quantity]) => {
      const product = LIFTING_PRODUCTS.find((p) => p.code === code)
      if (!product) throw new ApiError('conflict', 409, 'productUnknown')
      return { productCode: code, productName: product.name, quantity }
    })

  if (lines.length === 0) throw new ApiError('conflict', 409, 'allocationEmpty')
  // A rep recording their own allocation takes it from the dealer they work for.
  const signedIn = signedInPos()
  const from = signedIn === null || signedIn === body.srPosCode ? '30020001' : signedIn
  const id = `ALC-2026-${String(allocationSequence++).padStart(4, '0')}`
  takeStock(from, lines, id)
  moveStock(body.srPosCode, lines, id)
  return {
    id,
    srPosCode: body.srPosCode,
    allocatedOn: new Date().toISOString(),
    lines,
  }
}

/** Test hook — resets module state between cases. */
export function __resetLiftingMock(): void {
  keptAt.clear()
  __resetPromises()
  __resetOrderNotices()
  requests = seedAll()
  settled.clear()
  allocationSequence = 40
}
