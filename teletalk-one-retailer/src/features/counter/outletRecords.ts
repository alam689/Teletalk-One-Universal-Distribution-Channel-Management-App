import { DEMO_ACCOUNTS } from '../auth/demoAccounts'
import type { LedgerEntry, Outstanding, OutstandingItem } from './counterTypes'
import { __resetStockMoves } from './stockMoves'

/**
 * Mock dues and transactions, per outlet.
 *
 * An outlet sees its own. Everyone else who can open these screens oversees
 * outlets, so they see all of them together, with each due naming who owes it.
 *
 * The dealer's two ERP invoices are its demands in `liftingMock.ts`, same
 * number and same value. The retailer and the sub-dealer buy from the dealer,
 * so theirs are the dealer's own invoices.
 */

const daysAgo = (n: number, hour = 11, minute = 20): string => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(hour, minute, 0, 0)
  if (n === 0 && d.getTime() > Date.now()) return earlierToday(hour, minute)
  return d.toISOString()
}

/** Before a row's hour has come, today's rows keep their order but are past. */
function earlierToday(hour: number, minute: number): string {
  const midnight = new Date().setHours(0, 0, 0, 0)
  const share = (hour * 60 + minute) / (24 * 60)
  return new Date(midnight + (Date.now() - midnight) * share).toISOString()
}

/* --------------------------------- dues --------------------------------- */

/** `late` is days past due; negative is days still to go. */
const due = (
  id: string,
  bn: string,
  en: string,
  amount: number,
  late: number,
): OutstandingItem => ({
  id,
  what: { bn, en },
  amount,
  dueOn: daysAgo(late, 10),
  overdueDays: Math.max(0, late),
})

const DUES: Record<string, () => { creditLimit: number; items: OutstandingItem[] }> = {
  '20060794': () => ({
    creditLimit: 20_000,
    items: [
      due('HQ-INV-2026-0418', 'ডিলার ইনভয়েস — অগ্নি ৪০', 'Dealer invoice — Agni 40', 6400, -5),
      due(
        'HQ-INV-2026-0407',
        'ডিলার ইনভয়েস — স্ক্র্যাচকার্ড ৫০',
        'Dealer invoice — Scratch card 50',
        4800,
        3,
      ),
      due('ADJ-2026-0131', 'পিওএসএম সমন্বয়', 'POSM adjustment', 350, 14),
    ],
  }),
  '30020001': () => ({
    creditLimit: 300_000,
    items: [
      due(
        'ERP-INV-2026-3341',
        'ইআরপি ইনভয়েস — অগ্নি ৮০০',
        'ERP invoice — Agni 800',
        128_000,
        -6,
      ),
      due(
        'ERP-INV-2026-3298',
        'ইআরপি ইনভয়েস — আপন ও বর্ণমালা',
        'ERP invoice — Apon & Bornomala',
        88_000,
        3,
      ),
      due('ADJ-2026-0119', 'পিওএসএম সমন্বয়', 'POSM adjustment', 4500, 21),
    ],
  }),
  '30110001': () => ({
    creditLimit: 250_000,
    items: [
      due(
        'ERP-INV-2026-3347',
        'ইআরপি ইনভয়েস — আপন ৬০০',
        'ERP invoice — Apon 600',
        120_000,
        -8,
      ),
      due(
        'ERP-INV-2026-3305',
        'ইআরপি ইনভয়েস — বর্ণমালা ৩০০',
        'ERP invoice — Bornomala 300',
        36_000,
        4,
      ),
      due('ADJ-2026-0127', 'কুরিয়ার সমন্বয়', 'Courier adjustment', 2400, -2),
    ],
  }),
  '30120001': () => ({
    creditLimit: 150_000,
    items: [
      due(
        'HQ-INV-2026-0402',
        'ডিলার ইনভয়েস — অগ্নি ৫০০',
        'Dealer invoice — Agni 500',
        80_000,
        -4,
      ),
      due(
        'HQ-INV-2026-0388',
        'ডিলার ইনভয়েস — তারুণ্য ২০০',
        'Dealer invoice — Tarunno 200',
        32_000,
        1,
      ),
      due('ADJ-2026-0122', 'পিওএসএম সমন্বয়', 'POSM adjustment', 1500, 12),
    ],
  }),
}

/** The outlets that hold records of their own. */
export const OUTLET_POS = Object.keys(DUES).sort()

export const nameOf = (posCode: string) =>
  DEMO_ACCOUNTS.find((a) => a.posCode === posCode)?.session.name ?? { bn: posCode, en: posCode }

const sum = (items: OutstandingItem[]) => items.reduce((total, i) => total + i.amount, 0)

/** Money taken from an outlet since the app was opened, newest first. */
export interface CollectionRecord {
  id: string
  from: string
  /** Who took it. */
  by: string
  amount: number
  at: string
}

let collections: CollectionRecord[] = []

export function recordCollection(collection: CollectionRecord): void {
  collections = [collection, ...collections]
}

export const collectedBy = (posCode: string): CollectionRecord[] =>
  collections.filter((c) => c.by === posCode)

export const paidSince = (posCode: string): number =>
  collections.filter((c) => c.from === posCode).reduce((total, c) => total + c.amount, 0)

/** Invoices raised since the app was opened. */
let invoiced: { posCode: string; item: OutstandingItem }[] = []

/** An invoice is payable in two weeks. */
export function recordInvoice(
  posCode: string,
  invoice: Pick<OutstandingItem, 'id' | 'what' | 'amount'>,
): void {
  const item = { ...invoice, dueOn: daysAgo(-14, 10), overdueDays: 0 }
  invoiced = [{ posCode, item }, ...invoiced]
}

/** What an outlet still owes. A payment settles the oldest due first. */
function openDues(posCode: string): OutstandingItem[] {
  let left = paidSince(posCode)
  const stated = [
    ...invoiced.filter((i) => i.posCode === posCode).map((i) => i.item),
    ...DUES[posCode]().items,
  ]
  const owing = new Map<string, number>()
  for (const item of [...stated].sort((a, b) => a.dueOn.localeCompare(b.dueOn))) {
    const paid = Math.min(left, item.amount)
    left -= paid
    owing.set(item.id, item.amount - paid)
  }
  return stated
    .map((item) => ({ ...item, amount: owing.get(item.id) ?? item.amount }))
    .filter((item) => item.amount > 0)
}

/** With nobody signed in, the retailer's. */
export function duesFor(posCode: string | null): Outstanding {
  const pos = posCode ?? '20060794'
  const own = DUES[pos]?.()
  const items = own
    ? openDues(pos)
    : OUTLET_POS.flatMap((pos) =>
        openDues(pos).map((item) => ({
          ...item,
          what: {
            bn: `${nameOf(pos).bn} · ${item.what.bn}`,
            en: `${nameOf(pos).en} · ${item.what.en}`,
          },
        })),
      ).sort((a, b) => a.dueOn.localeCompare(b.dueOn))
  return {
    total: sum(items),
    overdue: sum(items.filter((i) => i.overdueDays > 0)),
    // A limit belongs to one outlet; a sum of them would mean nothing.
    creditLimit: own?.creditLimit,
    items,
  }
}

/* ----------------------------- transactions ----------------------------- */

export const AWAITING_DONOR = {
  bn: 'দাতা অপারেটরের অনুমোদনের অপেক্ষায়।',
  en: 'Awaiting the donor operator’s clearance.',
}
const NO_FINGERPRINT = {
  bn: 'আঙুলের ছাপ মেলেনি। বিভিএস ডিভাইসে আবার ছাপ নিন।',
  en: 'The fingerprint did not match. Capture it again on the BVS device.',
}
const REVERSED = {
  bn: 'গ্রাহকের অনুরোধে ফেরত দেওয়া হয়েছে।',
  en: 'Reversed at the customer’s request.',
}

const row = (
  id: string,
  kind: LedgerEntry['kind'],
  msisdn: string,
  amount: number | undefined,
  at: string,
  state: LedgerEntry['state'] = 'settled',
  note?: LedgerEntry['note'],
): LedgerEntry => ({ id, kind, msisdn, amount, at, state, note })

const LEDGERS: Record<string, () => LedgerEntry[]> = {
  '20060794': () => [
    row('ACT20268841', 'activation', '01512345678', 200, daysAgo(0, 12, 40)),
    row('RCH20268840', 'recharge', '01512345678', 50, daysAgo(0, 12, 42)),
    row('RCH20268839', 'recharge', '01718004411', 200, daysAgo(0, 10, 15)),
    row(
      'REP20268836',
      'replacement',
      '01555010101',
      undefined,
      daysAgo(0, 9, 5),
      'failed',
      NO_FINGERPRINT,
    ),
    row(
      'MNP20268830',
      'portIn',
      '01711223344',
      undefined,
      daysAgo(1, 16, 30),
      'pending',
      AWAITING_DONOR,
    ),
    row('RCH20268829', 'recharge', '01912004455', 100, daysAgo(1, 14, 2), 'reversed', REVERSED),
    row('ACT20268820', 'activation', '01566778899', 250, daysAgo(2, 11, 12)),
    row('PRD20268812', 'productSell', '01512345678', 500, daysAgo(3, 15, 48)),
  ],
  '30020001': () => [
    row('ACT20267318', 'activation', '01534120087', 200, daysAgo(0, 13, 5)),
    row('PRD20267315', 'productSell', '01534120087', 2800, daysAgo(0, 12, 10)),
    row('RCH20267311', 'recharge', '01521880046', 500, daysAgo(0, 11, 34)),
    row(
      'ACT20267302',
      'activation',
      '01534120152',
      150,
      daysAgo(0, 9, 50),
      'failed',
      NO_FINGERPRINT,
    ),
    row('RCH20267288', 'recharge', '01517706613', 1000, daysAgo(1, 17, 21)),
    row(
      'MNP20267280',
      'portIn',
      '01819450072',
      undefined,
      daysAgo(1, 15, 8),
      'pending',
      AWAITING_DONOR,
    ),
    row('OWN20267254', 'ownership', '01556330918', undefined, daysAgo(2, 12, 45)),
    row(
      'RCH20267239',
      'recharge',
      '01521880046',
      300,
      daysAgo(3, 10, 16),
      'reversed',
      REVERSED,
    ),
  ],
  '30110001': () => [
    row('RCH20265127', 'recharge', '01570221904', 398, daysAgo(0, 13, 22)),
    row('RCH20265126', 'recharge', '01558417730', 100, daysAgo(0, 12, 58)),
    row('ACT20265119', 'activation', '01570221904', 250, daysAgo(0, 10, 40)),
    row(
      'MNP20265108',
      'portIn',
      '01913370265',
      undefined,
      daysAgo(1, 20, 12),
      'pending',
      AWAITING_DONOR,
    ),
    row('PLN20265097', 'planMigration', '01526094418', undefined, daysAgo(1, 14, 37)),
    row('RCH20265090', 'recharge', '01526094418', 200, daysAgo(2, 21, 3), 'reversed', REVERSED),
  ],
  '30120001': () => [
    row('RCH20266452', 'recharge', '01540917726', 100, daysAgo(0, 12, 51)),
    row('ACT20266449', 'activation', '01540917802', 200, daysAgo(0, 11, 27)),
    row('REP20266443', 'replacement', '01553608147', undefined, daysAgo(0, 9, 33)),
    row('RCH20266431', 'recharge', '01553608147', 250, daysAgo(1, 16, 44)),
    row(
      'ACT20266420',
      'activation',
      '01540917655',
      150,
      daysAgo(1, 11, 9),
      'failed',
      NO_FINGERPRINT,
    ),
    row('PRD20266407', 'productSell', '01512806639', 1500, daysAgo(2, 15, 18)),
    row(
      'MNP20266398',
      'portIn',
      '01617725504',
      undefined,
      daysAgo(3, 13, 0),
      'pending',
      AWAITING_DONOR,
    ),
  ],
}

/** A ledger row, and which SIM or product it was. */
export type Sale = LedgerEntry & { productCode?: string }

/** What was done since the app was opened, newest first, by whose till it is. */
const sold = new Map<string, Sale[]>()

/** An admin has no till of its own, so it sells from the retailer's. */
export const tillOf = (posCode: string | null): string =>
  posCode && LEDGERS[posCode] ? posCode : '20060794'

export const soldSince = (posCode: string | null): Sale[] => sold.get(tillOf(posCode)) ?? []

export function recordSale(posCode: string | null, sale: Sale): void {
  sold.set(tillOf(posCode), [sale, ...soldSince(posCode)])
}

/** Airtime and products are paid for from the wallet; a SIM is already owned. */
export const paidFromWallet = (row: LedgerEntry): boolean =>
  row.kind === 'recharge' || row.kind === 'productSell'

/** Test hook — resets module state between cases. */
export function __resetSales(): void {
  sold.clear()
  collections = []
  invoiced = []
  __resetStockMoves()
}

export function ledgerFor(posCode: string | null): LedgerEntry[] {
  const own = LEDGERS[posCode ?? '20060794']?.()
  if (own) return [...soldSince(posCode), ...own]
  return OUTLET_POS.flatMap((pos) => ledgerFor(pos)).sort((a, b) => b.at.localeCompare(a.at))
}
