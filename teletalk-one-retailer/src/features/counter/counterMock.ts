import { toBengaliDigits } from '../../i18n/format'
import { ApiError } from '../../lib/http'
import { signedInPos } from '../auth/authMock'
import { commissionFiguresFor } from './commissionFigures'
import { campaignFiguresFor, salesFiguresFor, serialRange, stockFiguresFor, targetFiguresFor } from './outletFigures'
import { duesFor, ledgerFor } from './outletRecords'
import type {
  Campaign,
  CommissionStatement,
  CommissionSummary,
  CustomerRecord,
  Offer,
  Outstanding,
  LedgerEntry,
  NotificationItem,
  Period,
  SalesSummary,
  StatementLine,
  Stock,
  StockBatch,
  StockType,
  TargetSummary,
} from './counterTypes'

/**
 * In-repo mock of the read services — DMS stock, commission engine, CBS
 * ledger, EC lookup and the notification feed.
 *
 * Dates are generated relative to *now* rather than hard-coded, so the ledger
 * always has a "today" row and the relative-day formatting is actually
 * exercised whenever anyone opens the app. Hard-coded dates rot into a screen
 * where everything happened in August 2026.
 */

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

const daysAgo = (n: number, hour = 11, minute = 20): string => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

/* -------------------------------- stock --------------------------------- */

/** The retailer's boxes. Other accounts hold the same mix, scaled to their stock. */
const SIM_BATCHES: StockBatch[] = [
  {
    productCode: 'AGNI',
    productName: { bn: 'অগ্নি', en: 'Agni' },
    count: 62,
    receivedOn: daysAgo(9),
  },
  {
    productCode: 'BORNOMALA',
    productName: { bn: 'বর্ণমালা', en: 'Bornomala' },
    count: 41,
    receivedOn: daysAgo(9),
  },
  {
    productCode: 'TARUNNO',
    productName: { bn: 'তারুণ্য', en: 'Tarunno' },
    count: 33,
    receivedOn: daysAgo(2),
  },
  {
    productCode: 'APON',
    productName: { bn: 'আপন', en: 'Apon' },
    count: 12,
    receivedOn: daysAgo(24),
  },
]

/** Non-SIM stock: handsets, routers, scratch cards. No serial ranges. */
const PRODUCT_BATCHES: StockBatch[] = [
  {
    productCode: 'SCRATCH100',
    productName: { bn: 'স্ক্র্যাচকার্ড ১০০', en: 'Scratch card ৳100' },
    count: 54,
    receivedOn: daysAgo(6),
  },
  {
    productCode: 'SCRATCH50',
    productName: { bn: 'স্ক্র্যাচকার্ড ৫০', en: 'Scratch card ৳50' },
    count: 30,
    receivedOn: daysAgo(6),
  },
  {
    productCode: 'ROUTER4G',
    productName: { bn: 'ফোরজি রাউটার', en: '4G router' },
    count: 8,
    receivedOn: daysAgo(19),
  },
  {
    productCode: 'HANDSET',
    productName: { bn: 'ফিচার ফোন', en: 'Feature phone' },
    count: 4,
    receivedOn: daysAgo(31),
  },
]

export async function getStock(type: StockType): Promise<Stock> {
  await delay(600)
  const batches = type === 'sim' ? SIM_BATCHES : PRODUCT_BATCHES
  const { total, lowThreshold, counts } = stockFiguresFor(
    signedInPos(),
    type,
    batches.map((b) => b.count),
  )
  return {
    type,
    total,
    lowThreshold,
    batches: batches.map((b, i) => ({
      ...b,
      count: counts[i],
      ...(type === 'sim' ? serialRange(i, counts[i]) : {}),
    })),
  }
}

/* ----------------------------- commission ------------------------------- */

export async function getCommission(period: Period): Promise<CommissionSummary> {
  await delay(550)
  return commissionFiguresFor(signedInPos()).summary[period]
}

const MONTHS = [
  'জানু',
  'ফেব',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগ',
  'সেপ',
  'অক্টো',
  'নভে',
  'ডিসে',
]

export function monthLabel(offset: number): { period: string; label: { bn: string; en: string } } {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - offset)
  const en = d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
  return {
    period: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    // Server-owned display strings arrive already localised, digits included —
    // a Bangla label with a Latin year is exactly the mixed-language screen the
    // bilingual rule exists to prevent.
    label: { bn: `${MONTHS[d.getMonth()]} ${toBengaliDigits(String(d.getFullYear()))}`, en },
  }
}

/** A month is paid at its close: the evening of its last day. */
function closeOf(offset: number): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth() - offset + 1, 0, 18, 0).toISOString()
}

export function statementLinesFor(posCode: string | null): StatementLine[] {
  return commissionFiguresFor(posCode).statement.map((row, index) => {
    const { period, label } = monthLabel(index)
    const settled = row.earned === row.paid
    return {
      period,
      label,
      earned: row.earned,
      paid: row.paid,
      // The reference is what a retailer quotes when they ring to ask where
      // the money went, so an unsettled month deliberately has none.
      paidOn: settled ? closeOf(index) : undefined,
      reference: settled ? row.ref : undefined,
      status: settled ? 'paid' : 'pending',
    }
  })
}

export async function getCommissionStatement(): Promise<CommissionStatement> {
  await delay(600)
  const lines = statementLinesFor(signedInPos())
  return {
    totalEarned: lines.reduce((sum, l) => sum + l.earned, 0),
    totalPaid: lines.reduce((sum, l) => sum + l.paid, 0),
    lines,
  }
}

/* ----------------------------- outstanding ------------------------------ */

export async function getOutstanding(): Promise<Outstanding> {
  await delay(550)
  return duesFor(signedInPos())
}

/* -------------------------------- target -------------------------------- */

export async function getTarget(): Promise<TargetSummary> {
  await delay(500)
  const now = new Date()
  const figures = targetFiguresFor(signedInPos())
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  return {
    period: monthLabel(0).period,
    daysLeft: Math.max(0, endOfMonth.getDate() - now.getDate()),
    lines: [
      {
        code: 'activation',
        label: { bn: 'সিম অ্যাক্টিভেশন', en: 'SIM activation' },
        ...figures.activation,
        unit: 'count',
      },
      {
        code: 'recharge',
        label: { bn: 'রিচার্জ', en: 'Recharge' },
        ...figures.recharge,
        unit: 'money',
      },
      {
        code: 'productSell',
        label: { bn: 'প্রোডাক্ট বিক্রয়', en: 'Product sales' },
        ...figures.productSell,
        unit: 'count',
      },
    ],
  }
}

/* --------------------------- campaigns & offers -------------------------- */

export async function getCampaigns(): Promise<Campaign[]> {
  await delay(520)
  const progress = campaignFiguresFor(signedInPos())
  return [
    {
      id: 'CMP-2026-018',
      name: { bn: 'তারুণ্য অ্যাক্টিভেশন বোনাস', en: 'Tarunno activation bonus' },
      body: {
        bn: 'তারুণ্য প্যাকেজের প্রতিটি অ্যাক্টিভেশনে অতিরিক্ত ৳২০ কমিশন।',
        en: 'An extra ৳20 commission on every Tarunno activation.',
      },
      startsOn: daysAgo(12),
      endsOn: daysAgo(-18),
      enrolled: true,
      progress: progress.tarunno,
    },
    {
      id: 'CMP-2026-017',
      name: { bn: 'ঈদ রিচার্জ ক্যাম্পেইন', en: 'Eid recharge campaign' },
      body: {
        bn: 'মাসের রিচার্জ লক্ষ্য পূরণ করলে বাড়তি বোনাস।',
        en: 'An extra bonus for reaching your recharge goal for the month.',
      },
      startsOn: daysAgo(20),
      endsOn: daysAgo(-9),
      enrolled: true,
      progress: progress.recharge,
    },
    {
      id: 'CMP-2026-015',
      name: { bn: 'নতুন রিটেইলার রেফারেল', en: 'New retailer referral' },
      body: {
        bn: 'নতুন রিটেইলার আনলে ৳৫০০ — শুধু ডিলারদের জন্য।',
        en: '৳500 per new retailer enrolled. Dealers only.',
      },
      startsOn: daysAgo(40),
      endsOn: daysAgo(-40),
      enrolled: false,
    },
  ]
}

export async function getOffers(): Promise<Offer[]> {
  await delay(480)
  return [
    {
      id: 'OFR-101',
      name: { bn: '৩০ জিবি ৩০ দিন', en: '30GB for 30 days' },
      body: {
        bn: '৩০ দিনের মেয়াদে ৩০ জিবি ইন্টারনেট।',
        en: '30GB of internet, valid 30 days.',
      },
      price: 398,
      validity: { bn: '৩০ দিন', en: '30 days' },
      code: '*111*398#',
    },
    {
      id: 'OFR-102',
      name: { bn: 'বান্ডেল ৪৯', en: 'Bundle 49' },
      body: {
        bn: '৩ জিবি ও ৬০ মিনিট, ৭ দিনের মেয়াদ।',
        en: '3GB and 60 minutes, valid 7 days.',
      },
      price: 49,
      validity: { bn: '৭ দিন', en: '7 days' },
      code: '*111*49#',
    },
    {
      id: 'OFR-103',
      name: { bn: 'রাতের ইন্টারনেট', en: 'Night internet' },
      body: {
        bn: 'রাত ১২টা থেকে সকাল ৮টা পর্যন্ত ৫ জিবি।',
        en: '5GB between midnight and 8am.',
      },
      price: 99,
      validity: { bn: '৭ দিন', en: '7 days' },
      code: '*111*99#',
    },
  ]
}

/* ------------------------------- ledger --------------------------------- */

export async function getLedger(): Promise<LedgerEntry[]> {
  await delay(700)
  return ledgerFor(signedInPos())
}

/* -------------------------------- sales --------------------------------- */

export async function getSales(period: Period): Promise<SalesSummary> {
  await delay(650)
  const { points, ...totals } = salesFiguresFor(signedInPos(), period)
  return {
    period,
    ...totals,
    target: period === 'month' ? targetFiguresFor(signedInPos()).activation.target : undefined,
    points: points.map((p, i) => ({ day: daysAgo(points.length - 1 - i, 12, 0), ...p })),
  }
}

/* ------------------------------- customer ------------------------------- */

const CUSTOMERS: CustomerRecord[] = [
  {
    msisdn: '01512345678',
    name: { bn: 'মোছাঃ রেহানা পারভীন', en: 'Most. Rehana Parvin' },
    nid: '1234567890',
    status: 'active',
    productName: { bn: 'অগ্নি', en: 'Agni' },
    activatedOn: daysAgo(0, 12, 40),
  },
  {
    msisdn: '01566778899',
    name: { bn: 'মোঃ সাইফুল ইসলাম', en: 'Md. Saiful Islam' },
    nid: '9876543210123',
    status: 'active',
    productName: { bn: 'আপন', en: 'Apon' },
    activatedOn: daysAgo(2, 11, 12),
  },
  {
    msisdn: '01555010101',
    name: { bn: 'শামীমা আক্তার', en: 'Shamima Akter' },
    nid: '19911234567890123',
    status: 'barred',
    productName: { bn: 'বর্ণমালা', en: 'Bornomala' },
    activatedOn: daysAgo(430, 10, 0),
  },
]

/**
 * Lookup by MSISDN or NID. Deliberately exact-match only: a prefix search over
 * a subscriber base is a data-protection incident waiting to be demonstrated,
 * and the counter always has the whole number in front of it.
 */
export async function searchCustomers(query: string): Promise<CustomerRecord[]> {
  await delay(700)
  if (query.length < 10) throw new ApiError('generic', 400, 'searchTooShort')
  return CUSTOMERS.filter((c) => c.msisdn === query || c.nid === query)
}

/* ----------------------------- notifications ---------------------------- */

let notifications: NotificationItem[] = [
  {
    id: 'N-1041',
    title: { bn: 'সিম স্টক কমে আসছে', en: 'SIM stock running low' },
    body: {
      bn: 'আপন প্যাকেজের স্টক ১২টিতে নেমেছে। রিকুইজিশন দিন।',
      en: 'Apon stock is down to 12. Raise a requisition.',
    },
    at: daysAgo(0, 9, 30),
    read: false,
    severity: 'action',
  },
  {
    id: 'N-1040',
    title: { bn: 'কমিশন জমা হয়েছে', en: 'Commission credited' },
    body: {
      bn: 'গত সপ্তাহের কমিশন ৳২,৪৭০ আপনার টেলিচার্জ ব্যালান্সে যোগ হয়েছে।',
      en: '৳2,470 of last week’s commission has been added to your TeleCharge balance.',
    },
    at: daysAgo(1, 8, 0),
    read: false,
    severity: 'info',
  },
  {
    id: 'N-1039',
    title: { bn: 'বিভিএস রক্ষণাবেক্ষণ', en: 'BVS maintenance' },
    body: {
      bn: 'শুক্রবার রাত ১২টা থেকে ৩টা পর্যন্ত অ্যাক্টিভেশন বন্ধ থাকবে।',
      en: 'Activation will be unavailable Friday from 12am to 3am.',
    },
    at: daysAgo(2, 17, 45),
    read: false,
    severity: 'warn',
  },
  {
    id: 'N-1038',
    title: { bn: 'নতুন ক্যাম্পেইন', en: 'New campaign' },
    body: {
      bn: 'তারুণ্য প্যাকেজে অ্যাক্টিভেশন কমিশন ৳৭০ করা হয়েছে।',
      en: 'Activation commission on Tarunno has been raised to ৳70.',
    },
    at: daysAgo(5, 10, 0),
    read: true,
    severity: 'info',
  },
]

export async function getNotifications(): Promise<NotificationItem[]> {
  await delay(450)
  return notifications
}

export async function markNotificationsRead(ids: string[]): Promise<NotificationItem[]> {
  await delay(300)
  notifications = notifications.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n))
  return notifications
}

/** Test hook — resets module state between cases. */
export function __resetCounterMock(): void {
  notifications = notifications.map((n) => ({ ...n, read: n.id === 'N-1038' }))
}
