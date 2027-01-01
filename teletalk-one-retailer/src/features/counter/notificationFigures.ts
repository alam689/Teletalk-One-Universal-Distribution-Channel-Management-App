import { formatMoney, formatQuantity } from '../../i18n/format'
import { findAccount } from '../auth/demoAccounts'
import { CAPABILITIES_BY_ROLE } from '../auth/roles'
import type { Bilingual, Role } from '../auth/authTypes'
import { ordersAt } from './orderNotices'
import { commissionFiguresFor } from './commissionFigures'
import type { NotificationItem } from './counterTypes'
import { duesFor, OUTLET_POS } from './outletRecords'

/**
 * Mock notifications, per account.
 *
 * A notification that quotes a figure reads it from where the screen it points
 * to does, so following one never lands on a different number.
 */

const RETAILER = '20060794'

const daysAgo = (n: number, hour: number, minute = 0): string => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(hour, minute, 0, 0)
  // Nothing has arrived yet that is still to come today.
  return new Date(Math.min(d.getTime(), Date.now() - 60_000)).toISOString()
}

/** What is running low, for the notices that say so. */
export interface StockNotice {
  /** An outlet's or a rep's own boxes. */
  sims: { code: string; name: Bilingual; count: number }[]
  zonal: Bilingual[]
  central: Bilingual[]
}

/** `key` names the notice for good: others come and go around it. */
type Note = Omit<NotificationItem, 'id' | 'read'> & { key: string; read?: boolean }

const note = (
  key: string,
  at: string,
  severity: NotificationItem['severity'],
  title: [bn: string, en: string],
  body: [bn: string, en: string],
  read?: boolean,
): Note => ({
  key,
  at,
  severity,
  title: { bn: title[0], en: title[1] },
  body: { bn: body[0], en: body[1] },
  read,
})

/* ------------------------------- for outlets ------------------------------ */

const lowSims = (sims: StockNotice['sims']): Note[] =>
  sims.map(({ code, name, count }) =>
    note(
      `low-${code}`,
      daysAgo(0, 9, 30),
      'action',
      ['সিম স্টক কমে আসছে', 'SIM stock running low'],
      [
        `${name.bn} প্যাকেজের স্টক ${formatQuantity(count, 'bn')}টিতে নেমেছে। রিকুইজিশন দিন।`,
        `${name.en} stock is down to ${formatQuantity(count, 'en')}. Raise a requisition.`,
      ],
    ),
  )

function outletNotes(posCode: string, stock: StockNotice): Note[] {
  const paid = commissionFiguresFor(posCode).summary.week.paid
  const { overdue } = duesFor(posCode)
  return [
    ...lowSims(stock.sims),
    ...(overdue === 0
      ? []
      : [
          note(
            'overdue',
            daysAgo(0, 8),
            'warn',
            ['বকেয়ার তারিখ পেরিয়েছে', 'Payment overdue'],
            [
              `আপনার ${formatMoney(overdue, 'bn')} বকেয়া পরিশোধের তারিখ পেরিয়ে গেছে।`,
              `${formatMoney(overdue, 'en')} of your dues is past its payment date.`,
            ],
          ),
        ]),
    note(
      'commission',
      daysAgo(1, 8),
      'info',
      ['কমিশন জমা হয়েছে', 'Commission credited'],
      [
        `এই সপ্তাহের কমিশন ${formatMoney(paid, 'bn')} আপনার টেলিচার্জ ব্যালান্সে যোগ হয়েছে।`,
        `${formatMoney(paid, 'en')} of this week’s commission has been added to your TeleCharge balance.`,
      ],
    ),
  ]
}

/* -------------------------------- for staff ------------------------------- */

const overdueEverywhere = (): Note[] => {
  const overdue = OUTLET_POS.reduce((total, pos) => total + duesFor(pos).overdue, 0)
  if (overdue === 0) return []
  return [
    note(
      'outlets-overdue',
      daysAgo(0, 8),
      'warn',
      ['আউটলেটের বকেয়া', 'Outlet dues overdue'],
      [
        `আউটলেটগুলোর মোট ${formatMoney(overdue, 'bn')} বকেয়ার তারিখ পেরিয়ে গেছে।`,
        `${formatMoney(overdue, 'en')} of outlet dues is past its payment date.`,
      ],
    ),
  ]
}

const routeDues = (): Note[] => {
  const { total } = duesFor(RETAILER)
  if (total === 0) return []
  return [
    note(
      'route',
      daysAgo(0, 8),
      'action',
      ['আজকের রুট', 'Today’s route'],
      [
        `সিম ট্রেড কমিউনিকেশনের কাছে ${formatMoney(total, 'bn')} বকেয়া আছে।`,
        `Sim Trade Communication owes ${formatMoney(total, 'en')}.`,
      ],
    ),
  ]
}

const STAFF: Partial<Record<Role, (stock: StockNotice) => Note[]>> = {
  sr: () => routeDues(),
  fieldOfficer: () =>
    ordersAt('depositRaised').map(({ id, dealerName, at }) =>
      note(
        `deposit-slip-${id}`,
        at ?? daysAgo(1, 16),
        'info',
        ['জমা স্লিপ এসেছে', 'Deposit slip received'],
        [
          `${dealerName.bn} ${id} এর জমা স্লিপ দিয়েছে।`,
          `${dealerName.en} attached the deposit slip for ${id}.`,
        ],
      ),
    ),
  zonal: (stock) => [
    ...warehouseLow(
      'zonal-low',
      ['জোনাল গুদামে স্টক কম', 'Zonal warehouse running low'],
      stock.zonal,
    ),
    ...overdueEverywhere(),
  ],
  invoiceOfficer: () =>
    ordersAt('depositVerified').map(({ id, at }) =>
      note(
        `deposit-verified-${id}`,
        at ?? daysAgo(1, 11),
        'info',
        ['জমা যাচাই হয়েছে', 'Deposit verified'],
        [
          `${id} এর জমা যাচাই হয়েছে। এখন ইনভয়েস করা যাবে।`,
          `The deposit for ${id} is verified. It can be invoiced now.`,
        ],
      ),
    ),
  inventoryOfficer: (stock) => centralStockLow(stock),
  revenueAssurance: () => [
    ...ordersAt('invoiced').map(({ id, invoiceNumber = id, at }) =>
      note(
        `invoice-${id}`,
        at ?? daysAgo(1, 16),
        'info',
        ['নতুন ইনভয়েস', 'New invoice'],
        [
          `${invoiceNumber} আপনার যাচাইয়ের অপেক্ষায়।`,
          `${invoiceNumber} is waiting for your check.`,
        ],
      ),
    ),
    ...overdueEverywhere(),
  ],
  branchHead: () => overdueEverywhere(),
  csim: (stock) => centralStockLow(stock),
  admin: () => [
    note(
      'device-offline',
      daysAgo(1, 10),
      'warn',
      ['একটি ডিভাইস অফলাইন', 'A device is offline'],
      [
        'নিউ স্টার মোবাইলের ডিভাইস ২৮ দিন ধরে যোগাযোগ করেনি।',
        'New Star Mobile’s device has not reported for 28 days.',
      ],
    ),
    ...overdueEverywhere(),
  ],
}

/** "A", "A and B", "A, B and C". */
const listed = (names: string[], and: string) =>
  [names.slice(0, -1).join(', '), names.slice(-1)[0]].filter(Boolean).join(and)

/** Names the lines the warehouse page flags, and says nothing when none are. */
function warehouseLow(key: string, title: [string, string], names: Bilingual[]): Note[] {
  if (names.length === 0) return []
  const bn = listed(
    names.map((n) => n.bn),
    ' ও ',
  )
  const en = listed(
    names.map((n) => n.en),
    ' and ',
  )
  return [
    note(key, daysAgo(0, 9), 'warn', title, [
      `${bn} রিঅর্ডার সীমার নিচে নেমেছে।`,
      names.length === 1
        ? `${en} is below its reorder level.`
        : `${en} are below their reorder level.`,
    ]),
  ]
}

const centralStockLow = (stock: StockNotice): Note[] =>
  warehouseLow(
    'central-low',
    ['কেন্দ্রীয় গুদামে স্টক কম', 'Central warehouse running low'],
    stock.central,
  )

function staffNotes(role: Role, waiting: number | undefined, stock: StockNotice): Note[] {
  const own = STAFF[role]?.(stock) ?? []
  if (waiting === undefined) return own
  return [
    note(
      'approvals',
      daysAgo(0, 9, 30),
      'action',
      ['অনুমোদন অপেক্ষমাণ', 'Approvals waiting'],
      [
        `আজ সকালে আপনার কাছে ${formatQuantity(waiting, 'bn')}টি অনুমোদন অপেক্ষমাণ ছিল।`,
        `${formatQuantity(waiting, 'en')} approvals were waiting on you this morning.`,
      ],
    ),
    ...own,
  ]
}

/* --------------------------------- shared --------------------------------- */

const MAINTENANCE = () =>
  note(
    'maintenance',
    daysAgo(2, 17, 45),
    'warn',
    ['বিভিএস রক্ষণাবেক্ষণ', 'BVS maintenance'],
    [
      'শুক্রবার রাত ১২টা থেকে ৩টা পর্যন্ত অ্যাক্টিভেশন বন্ধ থাকবে।',
      'Activation will be unavailable Friday from 12am to 3am.',
    ],
  )

const CAMPAIGN = () =>
  note(
    'campaign',
    daysAgo(5, 10),
    'info',
    ['নতুন ক্যাম্পেইন', 'New campaign'],
    [
      'তারুণ্য প্যাকেজে অ্যাক্টিভেশন কমিশন ৳৭০ করা হয়েছে।',
      'Activation commission on Tarunno has been raised to ৳70.',
    ],
    true,
  )

/** `stock` is what is low now, which `counterMock.ts` counts. */
export function notificationsFor(
  posCode: string | null,
  stock: StockNotice,
): NotificationItem[] {
  const account = findAccount(posCode ?? RETAILER) ?? findAccount(RETAILER)
  if (!account) return []
  const { posCode: pos, role, session } = account
  const notes = OUTLET_POS.includes(pos)
    ? outletNotes(pos, stock)
    : staffNotes(role, session.stats.pendingApprovals, stock)
  return [
    ...notes,
    MAINTENANCE(),
    ...(CAPABILITIES_BY_ROLE[role].includes('campaign.view') ? [CAMPAIGN()] : []),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ key, ...n }) => ({ ...n, id: `N-${pos}-${key}`, read: n.read ?? false }))
}
