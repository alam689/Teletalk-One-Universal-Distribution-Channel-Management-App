import { formatMoney, formatQuantity } from '../../i18n/format'
import { findAccount } from '../auth/demoAccounts'
import { CAPABILITIES_BY_ROLE } from '../auth/roles'
import type { Role } from '../auth/authTypes'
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

type Note = Omit<NotificationItem, 'id' | 'read'> & { read?: boolean }

const note = (
  at: string,
  severity: NotificationItem['severity'],
  title: [bn: string, en: string],
  body: [bn: string, en: string],
  read?: boolean,
): Note => ({
  at,
  severity,
  title: { bn: title[0], en: title[1] },
  body: { bn: body[0], en: body[1] },
  read,
})

/* ------------------------------- for outlets ------------------------------ */

function outletNotes(posCode: string, apon: number | undefined): Note[] {
  const paid = commissionFiguresFor(posCode).summary.week.paid
  const { overdue } = duesFor(posCode)
  return [
    ...(apon === undefined
      ? []
      : [
          note(
            daysAgo(0, 9, 30),
            'action',
            ['সিম স্টক কমে আসছে', 'SIM stock running low'],
            [
              `আপন প্যাকেজের স্টক ${formatQuantity(apon, 'bn')}টিতে নেমেছে। রিকুইজিশন দিন।`,
              `Apon stock is down to ${formatQuantity(apon, 'en')}. Raise a requisition.`,
            ],
          ),
        ]),
    ...(overdue === 0
      ? []
      : [
          note(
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

const overdueEverywhere = (): Note => {
  const overdue = OUTLET_POS.reduce((total, pos) => total + duesFor(pos).overdue, 0)
  return note(
    daysAgo(0, 8),
    'warn',
    ['আউটলেটের বকেয়া', 'Outlet dues overdue'],
    [
      `আউটলেটগুলোর মোট ${formatMoney(overdue, 'bn')} বকেয়ার তারিখ পেরিয়ে গেছে।`,
      `${formatMoney(overdue, 'en')} of outlet dues is past its payment date.`,
    ],
  )
}

/** The stock lines are the ones below reorder level in `liftingMock.ts`. */
const STAFF: Partial<Record<Role, () => Note[]>> = {
  sr: () => [
    note(
      daysAgo(0, 8),
      'action',
      ['আজকের রুট', 'Today’s route'],
      [
        `সিম ট্রেড কমিউনিকেশনের কাছে ${formatMoney(duesFor(RETAILER).total, 'bn')} বকেয়া আছে।`,
        `Sim Trade Communication owes ${formatMoney(duesFor(RETAILER).total, 'en')}.`,
      ],
    ),
  ],
  fieldOfficer: () => [
    note(
      daysAgo(1, 16),
      'info',
      ['জমা স্লিপ এসেছে', 'Deposit slip received'],
      [
        'মেসার্স হক এন্টারপ্রাইজ LR-2026-0103 এর জমা স্লিপ দিয়েছে।',
        'M/S Haque Enterprise attached the deposit slip for LR-2026-0103.',
      ],
    ),
  ],
  zonal: () => [
    note(
      daysAgo(0, 9),
      'warn',
      ['জোনাল গুদামে স্টক কম', 'Zonal warehouse running low'],
      [
        'বর্ণমালা ও আপন রিঅর্ডার সীমার নিচে নেমেছে।',
        'Bornomala and Apon are below their reorder level.',
      ],
    ),
    overdueEverywhere(),
  ],
  invoiceOfficer: () => [
    note(
      daysAgo(1, 11),
      'info',
      ['জমা যাচাই হয়েছে', 'Deposit verified'],
      [
        'LR-2026-0104 এর জমা যাচাই হয়েছে। এখন ইনভয়েস করা যাবে।',
        'The deposit for LR-2026-0104 is verified. It can be invoiced now.',
      ],
    ),
  ],
  inventoryOfficer: () => [centralStockLow()],
  revenueAssurance: () => [
    note(
      daysAgo(1, 16),
      'info',
      ['নতুন ইনভয়েস', 'New invoice'],
      [
        'ERP-INV-2026-3341 আপনার যাচাইয়ের অপেক্ষায়।',
        'ERP-INV-2026-3341 is waiting for your check.',
      ],
    ),
    overdueEverywhere(),
  ],
  branchHead: () => [overdueEverywhere()],
  csim: () => [centralStockLow()],
  admin: () => [
    note(
      daysAgo(1, 10),
      'warn',
      ['একটি ডিভাইস অফলাইন', 'A device is offline'],
      [
        'নিউ স্টার মোবাইলের ডিভাইস ২৮ দিন ধরে যোগাযোগ করেনি।',
        'New Star Mobile’s device has not reported for 28 days.',
      ],
    ),
    overdueEverywhere(),
  ],
}

function centralStockLow(): Note {
  return note(
    daysAgo(0, 9),
    'warn',
    ['কেন্দ্রীয় গুদামে স্টক কম', 'Central warehouse running low'],
    [
      'তারুণ্য ও আপন রিঅর্ডার সীমার নিচে নেমেছে।',
      'Tarunno and Apon are below their reorder level.',
    ],
  )
}

function staffNotes(role: Role, waiting: number | undefined): Note[] {
  const own = STAFF[role]?.() ?? []
  if (waiting === undefined) return own
  return [
    note(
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
    daysAgo(5, 10),
    'info',
    ['নতুন ক্যাম্পেইন', 'New campaign'],
    [
      'তারুণ্য প্যাকেজে অ্যাক্টিভেশন কমিশন ৳৭০ করা হয়েছে।',
      'Activation commission on Tarunno has been raised to ৳70.',
    ],
    true,
  )

/** `apon` is the outlet's own count; an outlet that holds no stock passes none. */
export function notificationsFor(
  posCode: string | null,
  apon: number | undefined,
): NotificationItem[] {
  const account = findAccount(posCode ?? RETAILER) ?? findAccount(RETAILER)
  if (!account) return []
  const { posCode: pos, role, session } = account
  const notes = OUTLET_POS.includes(pos)
    ? outletNotes(pos, apon)
    : staffNotes(role, session.stats.pendingApprovals)
  return [
    ...notes,
    MAINTENANCE(),
    ...(CAPABILITIES_BY_ROLE[role].includes('campaign.view') ? [CAMPAIGN()] : []),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((n, i) => ({ ...n, id: `N-${pos}-${i + 1}`, read: n.read ?? false }))
}
