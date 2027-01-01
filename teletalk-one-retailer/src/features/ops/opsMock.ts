import { ApiError } from '../../lib/http'
import type { OutboxEntry } from '../../lib/outbox'
import { signedInPos } from '../auth/authMock'
import { findAccount } from '../auth/demoAccounts'
import {
  duesFor,
  ledgerFor,
  nameOf,
  OUTLET_POS,
  recordCollection,
  soldSince,
} from '../counter/outletRecords'
import { getStock, takeStock } from '../counter/counterMock'
import { customersMatching, findCustomer } from '../counter/customerRecords'
import { moveStock, shelfOf } from '../counter/stockMoves'
import {
  COMPLAINT_SEEDS,
  REQUISITION_SEEDS,
  seesComplaint,
  seesRequisition,
  type RequisitionSeed,
} from './caseRecords'
import { settlementsFor, walletFor } from './moneyFigures'
import { performanceFor, subsidyFor } from './scoreFigures'
import { CHANNEL_PRODUCTS as LIFTING_PRODUCTS } from './products'
import type {
  Collection,
  Complaint,
  ComplaintCategory,
  CustomerProfile,
  CustomerSim,
  Movement,
  NewCollection,
  NewComplaint,
  NewMovement,
  NewReconcile,
  NewRequisition,
  Performance,
  ReconcileLine,
  ReconcileResult,
  Requisition,
  RequisitionAction,
  RequisitionLine,
  Settlement,
  SubsidySummary,
  Wallet,
} from './opsTypes'

/**
 * In-repo mock for outlet operations.
 *
 * Same rules as the other mocks: dates are relative to now so the SLA clocks
 * and "3 days late" figures are live rather than frozen, and every named
 * failure path is reachable so it can be given a remedy before the real
 * integration exists.
 */

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

const hoursFromNow = (h: number): string => new Date(Date.now() + h * 3_600_000).toISOString()
const daysAgo = (n: number, hour = 11): string => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(hour, 30, 0, 0)
  return d.toISOString()
}

const product = (code: string) => {
  const found = LIFTING_PRODUCTS.find((p: { code: string }) => p.code === code)
  if (!found) throw new ApiError('conflict', 409, 'productUnknown')
  return found
}

/* ----------------------------- requisition ------------------------------ */

/** With nobody signed in, the retailer. */
const viewer = () => signedInPos() ?? '20060794'

let requisitionSequence = 30

function requisitionLines(spec: [string, number, number?][]): RequisitionLine[] {
  return spec.map(([code, requested, approved]) => ({
    productCode: code,
    productName: product(code).name,
    requested,
    approved,
  }))
}

const CSIM_DESK = {
  actorPosCode: '30090001',
  actorName: { bn: 'সিএসআইএম ডেস্ক', en: 'CSIM desk' },
}
const INVENTORY_DESK = {
  actorPosCode: '30060001',
  actorName: { bn: 'ইনভেন্টরি ডেস্ক', en: 'Inventory desk' },
}

function toRequisition(seed: RequisitionSeed): Requisition {
  const { id, posCode, stage, raisedDaysAgo: days, note, reply } = seed
  const name = nameOf(posCode)
  const history: Requisition['history'] = [
    { at: daysAgo(days, 9), action: 'create', actorPosCode: posCode, actorName: name, note },
  ]
  if (stage !== 'raised') {
    history.push({
      at: daysAgo(days - 1),
      action: stage === 'rejected' ? 'reject' : 'approve',
      ...CSIM_DESK,
      note: reply,
    })
  }
  if (stage === 'fulfilled') {
    history.push({ at: daysAgo(days - 2), action: 'fulfil', ...INVENTORY_DESK })
  }
  return {
    id,
    stage,
    outletPosCode: posCode,
    outletName: name,
    raisedOn: history[0].at,
    lines: requisitionLines(seed.lines),
    history,
  }
}

function seedRequisitions(): Requisition[] {
  requisitionSequence = 30
  return REQUISITION_SEEDS.map(toRequisition)
}

let requisitions: Requisition[] = seedRequisitions()

export const requisitionsFor = (posCode: string): Requisition[] =>
  requisitions.filter((r) => seesRequisition(posCode, r.outletPosCode))

export async function getRequisitions(): Promise<Requisition[]> {
  await delay(600)
  return requisitionsFor(viewer())
}

function createRequisition(body: NewRequisition & { actorPosCode: string }): Requisition {
  const lines = Object.entries(body.quantities)
    .filter(([, quantity]) => quantity > 0)
    .map(([code, quantity]) => ({
      productCode: code,
      productName: product(code).name,
      requested: quantity,
    }))
  if (lines.length === 0) throw new ApiError('conflict', 409, 'demandEmpty')

  const created: Requisition = {
    id: `RQ-2026-${String(requisitionSequence++).padStart(4, '0')}`,
    stage: 'raised',
    outletPosCode: body.actorPosCode,
    outletName: nameOf(body.actorPosCode),
    raisedOn: new Date().toISOString(),
    lines,
    history: [
      {
        at: new Date().toISOString(),
        action: 'create',
        actorPosCode: body.actorPosCode,
        actorName: nameOf(body.actorPosCode),
        note: body.note,
      },
    ],
  }
  requisitions = [created, ...requisitions]
  return created
}

function actOnRequisition(body: RequisitionAction & { actorPosCode: string }): Requisition {
  const current = requisitions.find((r) => r.id === body.requisitionId)
  if (!current) throw new ApiError('notFound', 404, 'requestNotFound')
  if (current.stage !== (body.action === 'fulfil' ? 'approved' : 'raised')) {
    throw new ApiError('conflict', 409, 'conflict')
  }

  const stage =
    body.action === 'approve' ? 'approved' : body.action === 'fulfil' ? 'fulfilled' : 'rejected'
  const next: Requisition = {
    ...current,
    stage,
    lines:
      body.approvedQuantities === undefined
        ? current.lines
        : current.lines.map((line) => ({
            ...line,
            approved: body.approvedQuantities?.[line.productCode] ?? line.requested,
          })),
    history: [
      ...current.history,
      {
        at: new Date().toISOString(),
        action: body.action,
        actorPosCode: body.actorPosCode,
        actorName:
          body.action === 'fulfil'
            ? nameOf(body.actorPosCode)
            : { bn: 'অনুমোদনকারী', en: 'Approver' },
        note: body.note,
      },
    ],
  }
  // Whoever hands it over supplies it from their own shelf.
  if (body.action === 'fulfil') {
    const goods = next.lines.map((line) => ({
      productCode: line.productCode,
      quantity: line.approved ?? line.requested,
    }))
    takeStock(body.actorPosCode, goods, next.id)
    moveStock(next.outletPosCode, goods, next.id)
  }
  requisitions = requisitions.map((r) => (r.id === next.id ? next : r))
  return next
}

/* ------------------------------ complaints ------------------------------ */

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  {
    code: 'activationFailed',
    label: { bn: 'অ্যাক্টিভেশন হয়নি', en: 'Activation did not complete' },
    slaHours: 24,
  },
  {
    code: 'rechargeMissing',
    label: { bn: 'রিচার্জ পৌঁছায়নি', en: 'Recharge not received' },
    slaHours: 4,
  },
  {
    code: 'commissionMissing',
    label: { bn: 'কমিশন জমা হয়নি', en: 'Commission not credited' },
    slaHours: 72,
  },
  { code: 'stockShortage', label: { bn: 'স্টকে ঘাটতি', en: 'Stock shortage' }, slaHours: 48 },
  { code: 'deviceIssue', label: { bn: 'ডিভাইস সমস্যা', en: 'Device problem' }, slaHours: 48 },
  { code: 'other', label: { bn: 'অন্যান্য', en: 'Something else' }, slaHours: 72 },
]

let complaintSequence = 400

/** `posCode` is who raised it. The record the screens read does not carry it. */
interface RaisedComplaint {
  posCode: string
  complaint: Complaint
}

function seedComplaints(): RaisedComplaint[] {
  complaintSequence = 400
  return COMPLAINT_SEEDS.map(({ posCode, category: code, raisedHoursAgo, reply, ...seed }) => {
    const category = COMPLAINT_CATEGORIES.find((c) => c.code === code)
    if (!category) throw new Error(`unknown category ${code}`)
    const updates = reply
      ? [{ at: hoursFromNow(-reply.hoursAgo), by: reply.by, note: reply.note }]
      : []
    return {
      posCode,
      complaint: {
        ...seed,
        category: code,
        categoryLabel: category.label,
        raisedOn: hoursFromNow(-raisedHoursAgo),
        slaDueOn: hoursFromNow(category.slaHours - raisedHoursAgo),
        resolvedOn: seed.status === 'resolved' ? updates[0]?.at : undefined,
        updates,
      },
    }
  })
}

let complaints: RaisedComplaint[] = seedComplaints()

/** Somebody else's complaint says whose it is. */
export const complaintsFor = (posCode: string): Complaint[] =>
  complaints
    .filter((c) => seesComplaint(posCode, c.posCode))
    .map(({ posCode: raiser, complaint }) =>
      raiser === posCode
        ? complaint
        : { ...complaint, subject: `${nameOf(raiser).bn} · ${complaint.subject}` },
    )

export async function getComplaints(): Promise<Complaint[]> {
  await delay(600)
  return complaintsFor(viewer())
}

function createComplaint(body: NewComplaint): Complaint {
  const category = COMPLAINT_CATEGORIES.find((c) => c.code === body.category)
  if (!category) throw new ApiError('conflict', 409, 'categoryUnknown')

  const created: Complaint = {
    id: `CMP-2026-${String(complaintSequence++).padStart(4, '0')}`,
    category: category.code,
    categoryLabel: category.label,
    subject: body.subject,
    msisdn: body.msisdn || undefined,
    status: 'open',
    raisedOn: new Date().toISOString(),
    slaDueOn: hoursFromNow(category.slaHours),
    updates: body.detail
      ? [{ at: new Date().toISOString(), by: nameOf(viewer()), note: body.detail }]
      : [],
  }
  complaints = [{ posCode: viewer(), complaint: created }, ...complaints]
  return created
}

/* -------------------------------- wallet -------------------------------- */

export async function getWallet(): Promise<Wallet> {
  await delay(550)
  return walletFor(signedInPos())
}

let collectionSequence = 1

function collect(body: NewCollection): Collection {
  if (body.amount <= 0) throw new ApiError('conflict', 409, 'amountRequired')
  if (body.amount > 100_000) throw new ApiError('forbidden', 403, 'collectionTooLarge')
  // More than is owed is a mistyped amount.
  if (
    OUTLET_POS.includes(body.fromPosCode) &&
    body.amount > duesFor(body.fromPosCode).total
  ) {
    throw new ApiError('conflict', 409, 'collectionAboveDues')
  }
  const collection: Collection = {
    id: `COL-2026-${String(collectionSequence++).padStart(4, '0')}`,
    fromPosCode: body.fromPosCode,
    amount: body.amount,
    method: body.method,
    collectedOn: new Date().toISOString(),
  }
  recordCollection({
    id: collection.id,
    from: body.fromPosCode,
    by: viewer(),
    amount: body.amount,
    at: collection.collectedOn,
  })
  return collection
}

/* ----------------------------- settlement ------------------------------- */

export async function getSettlements(): Promise<Settlement[]> {
  await delay(600)
  return settlementsFor(signedInPos())
}

/* ------------------------------- subsidy -------------------------------- */

export async function getSubsidy(): Promise<SubsidySummary> {
  await delay(520)
  return subsidyFor(signedInPos())
}

/* --------------------------- stock movements ---------------------------- */

export const RETURN_REASONS = ['damaged', 'expired', 'wrongProduct', 'slowMoving'] as const

export async function getReconcileLines(): Promise<ReconcileLine[]> {
  // The same stock the stock screens list, or the count could never agree.
  const [sim, other] = await Promise.all([getStock('sim'), getStock('product')])
  return [...sim.batches, ...other.batches.filter((b) => b.productCode === 'SCRATCH100')].map(
    (b) => ({ productCode: b.productCode, productName: b.productName, system: b.count }),
  )
}

let movementSequence = 70

function move(body: NewMovement): Movement {
  const lines = body.lines.filter((l) => l.quantity > 0)
  if (lines.length === 0) throw new ApiError('conflict', 409, 'movementEmpty')
  if (body.kind === 'return' && !body.reasonCode) {
    throw new ApiError('conflict', 409, 'reasonRequired')
  }
  if (body.kind === 'transfer' && !body.toPosCode) {
    throw new ApiError('conflict', 409, 'destinationRequired')
  }
  // A transfer to yourself is a typo, and one that would quietly balance.
  const to = body.kind === 'transfer' ? body.toPosCode : undefined
  if (to && shelfOf(to) === shelfOf(viewer())) {
    throw new ApiError('conflict', 409, 'destinationSameOutlet')
  }
  // Some staff hold no stock, so there is no shelf there to send it to.
  const receiver = to ? findAccount(to) : undefined
  if (to && receiver?.session.stats.simStock === undefined && receiver && !OUTLET_POS.includes(to)) {
    throw new ApiError('notFound', 404, 'outletNotFound')
  }
  const id = `MOV-2026-${String(movementSequence++).padStart(4, '0')}`
  takeStock(viewer(), lines, id)
  if (to) moveStock(to, lines, id)
  return {
    id,
    kind: body.kind,
    raisedOn: new Date().toISOString(),
    status: 'submitted',
    lines,
  }
}

function reconcile(body: NewReconcile, lines: ReconcileLine[]): ReconcileResult {
  const variance: Record<string, number> = {}
  for (const line of lines) {
    const counted = body.counts[line.productCode]
    if (counted === undefined) continue
    variance[line.productCode] = counted - line.system
  }
  if (Object.keys(variance).length === 0) throw new ApiError('conflict', 409, 'countEmpty')
  // What was counted is what there is.
  const id = `RCN-2026-${String(movementSequence++).padStart(4, '0')}`
  moveStock(
    viewer(),
    Object.entries(variance).map(([productCode, quantity]) => ({ productCode, quantity })),
    id,
  )
  return {
    id,
    countedOn: new Date().toISOString(),
    variance,
  }
}

/* ----------------------------- customer 360 ----------------------------- */

/** The customer the demo opens with; any number not on record shows hers. */
const DEMO_CUSTOMER = '01512345678'
/** Her second SIM, and what she recharged before the ledger starts. */
const OLD_SIM: CustomerSim = {
  msisdn: '01598877665',
  status: 'inactive',
  productName: { bn: 'বর্ণমালা', en: 'Bornomala' },
  activatedOn: daysAgo(420, 10),
}
const EARLIER = { balance: 47.5, recharged: 590 }

export async function getCustomerProfile(msisdn: string): Promise<CustomerProfile> {
  await delay(750)
  if (msisdn.endsWith('00')) throw new ApiError('notFound', 404, 'msisdnNotFound')

  const known = findCustomer(msisdn)
  const customer = known ?? findCustomer(DEMO_CUSTOMER)
  if (!customer) throw new ApiError('notFound', 404, 'msisdnNotFound')
  const hers = !known || msisdn === DEMO_CUSTOMER

  const rows = (pos: string, number: string) =>
    ledgerFor(pos).filter((row) => row.msisdn === number)
  const everywhere = (number: string) =>
    OUTLET_POS.flatMap((pos) => rows(pos, number)).sort((a, b) => b.at.localeCompare(a.at))
  const transactions = [
    ...everywhere(msisdn),
    ...(known ? [] : everywhere(DEMO_CUSTOMER).map((row) => ({ ...row, msisdn }))),
  ]
  const recharges = transactions.filter((r) => r.kind === 'recharge' && r.state === 'settled')
  const total = (amounts: { amount?: number }[]) =>
    amounts.reduce((sum, { amount }) => sum + (amount ?? 0), 0)
  // What was already on the record is in the opening balance.
  const added = OUTLET_POS.flatMap((pos) => soldSince(pos)).filter(
    (sale) => sale.msisdn === msisdn && sale.kind === 'recharge',
  )

  return {
    msisdn,
    name: customer.name,
    nid: customer.nid,
    balance: (hers ? EARLIER.balance : 0) + total(added),
    planName: customer.productName,
    lastRechargeOn: recharges[0]?.at,
    rechargeLast30Days: (hers ? EARLIER.recharged : 0) + total(recharges),
    sims: [
      ...customersMatching(customer.nid).map((c) => ({
        msisdn: known ? c.msisdn : msisdn,
        status: c.status,
        productName: c.productName,
        activatedOn: c.activatedOn,
      })),
      ...(hers ? [OLD_SIM] : []),
    ],
    recentTransactions: transactions,
  }
}

/* ----------------------------- performance ------------------------------ */

export async function getPerformance(): Promise<Performance> {
  await delay(600)
  return performanceFor(signedInPos())
}

/* ---------------------------- queued mutations --------------------------- */

const settled = new Map<string, unknown>()

/** The outbox transport for every mutation in this module. */
export async function handleOpsMutation(entry: OutboxEntry): Promise<unknown> {
  const replay = settled.get(entry.id)
  if (replay) return replay

  await delay(750)
  const body = entry.body as Record<string, unknown>
  let result: unknown

  switch (entry.path) {
    case '/requisitions':
      result = createRequisition(body as unknown as NewRequisition & { actorPosCode: string })
      break
    case '/requisitions/actions':
      result = actOnRequisition(body as unknown as RequisitionAction & { actorPosCode: string })
      break
    case '/complaints':
      result = createComplaint(body as unknown as NewComplaint)
      break
    case '/wallet/collect':
      result = collect(body as unknown as NewCollection)
      break
    case '/stock/movements':
      result = move(body as unknown as NewMovement)
      break
    case '/stock/reconcile':
      result = reconcile(body as unknown as NewReconcile, await getReconcileLines())
      break
    default:
      throw new ApiError('notFound', 404, 'generic')
  }

  settled.set(entry.id, result)
  return result
}

/** Test hook — resets module state between cases. */
export function __resetOpsMock(): void {
  requisitions = seedRequisitions()
  complaints = seedComplaints()
  movementSequence = 70
  collectionSequence = 1
  settled.clear()
}
