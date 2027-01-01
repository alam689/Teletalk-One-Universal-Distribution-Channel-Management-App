import { outletsSeenBy } from '../counter/commissionFigures'
import type { ComplaintStatus, RequisitionStage } from './opsTypes'

/**
 * Mock requisitions and complaints, per account, as plain data.
 *
 * `opsMock.ts` turns these into the records the screens read. Who may see whose
 * is decided here too: an account sees its own, a dealer also sees the
 * requisitions of the outlets it supplies, and those who oversee outlets see
 * every outlet's.
 */

/* ----------------------------- requisitions ------------------------------ */

export interface RequisitionSeed {
  id: string
  posCode: string
  stage: RequisitionStage
  raisedDaysAgo: number
  lines: [code: string, requested: number, approved?: number][]
  note?: string
  /** What the approver wrote. */
  reply?: string
}

/** Newest first. */
export const REQUISITION_SEEDS: RequisitionSeed[] = [
  {
    id: 'RQ-2026-0029',
    posCode: '30120001',
    stage: 'raised',
    raisedDaysAgo: 1,
    lines: [
      ['AGNI', 300],
      ['TARUNNO', 150],
    ],
    note: 'মিরপুর-১১ এর রিটেইলারদের জন্য',
  },
  {
    id: 'RQ-2026-0028',
    posCode: '30020001',
    stage: 'raised',
    raisedDaysAgo: 1,
    lines: [
      ['TARUNNO', 600],
      ['SCRATCH100', 2000],
    ],
    note: 'তারুণ্য ক্যাম্পেইনের জন্য বাড়তি স্টক',
  },
  {
    id: 'RQ-2026-0027',
    posCode: '20060794',
    stage: 'raised',
    raisedDaysAgo: 1,
    lines: [['SCRATCH100', 200]],
    note: 'স্ক্র্যাচকার্ড শেষ হয়ে আসছে',
  },
  {
    id: 'RQ-2026-0026',
    posCode: '30110001',
    stage: 'approved',
    raisedDaysAgo: 3,
    lines: [['APON', 200, 150]],
    note: 'অনলাইন অর্ডারের জন্য',
    reply: 'কেন্দ্রীয় স্টক অনুযায়ী ১৫০ ছাড়া হলো',
  },
  {
    id: 'RQ-2026-0025',
    posCode: '20060794',
    stage: 'approved',
    raisedDaysAgo: 4,
    lines: [['AGNI', 100, 60]],
    reply: 'কেন্দ্রীয় স্টক অনুযায়ী ৬০ ছাড়া হলো',
  },
  {
    id: 'RQ-2026-0022',
    posCode: '30120001',
    stage: 'rejected',
    raisedDaysAgo: 7,
    lines: [['BORNOMALA', 400]],
    reply: 'আপনার স্টকে এখনো যথেষ্ট বর্ণমালা আছে।',
  },
  {
    id: 'RQ-2026-0021',
    posCode: '30020001',
    stage: 'fulfilled',
    raisedDaysAgo: 8,
    lines: [['BORNOMALA', 500, 500]],
  },
  {
    id: 'RQ-2026-0019',
    posCode: '20060794',
    stage: 'fulfilled',
    raisedDaysAgo: 11,
    lines: [['TARUNNO', 50, 50]],
  },
  {
    id: 'RQ-2026-0018',
    posCode: '30110001',
    stage: 'fulfilled',
    raisedDaysAgo: 12,
    lines: [['AGNI', 250, 250]],
  },
]

/** The retailer and the sub-dealer buy from the dealer; see `outletRecords.ts`. */
const SUPPLIED_BY: Record<string, string[]> = { '30020001': ['20060794', '30120001'] }

const isOverseer = (posCode: string) => outletsSeenBy(posCode).length > 1

export const seesRequisition = (viewer: string, raiser: string): boolean =>
  viewer === raiser || isOverseer(viewer) || !!SUPPLIED_BY[viewer]?.includes(raiser)

/* ------------------------------ complaints ------------------------------- */

export interface ComplaintSeed {
  id: string
  posCode: string
  category: string
  subject: string
  msisdn?: string
  status: ComplaintStatus
  /** The deadline follows from this and the category's SLA. */
  raisedHoursAgo: number
  reply?: { hoursAgo: number; by: { bn: string; en: string }; note: string }
}

const HELPDESK = { bn: 'হেল্পডেস্ক', en: 'Helpdesk' }
const FIELD_SUPPORT = { bn: 'ফিল্ড সাপোর্ট', en: 'Field support' }
const INVENTORY = { bn: 'ইনভেন্টরি ডেস্ক', en: 'Inventory desk' }

/**
 * Newest first. Each outlet has one past its deadline on purpose: that is the
 * state the tracking screen exists to make impossible to miss.
 */
export const COMPLAINT_SEEDS: ComplaintSeed[] = [
  {
    id: 'CMP-2026-0399',
    posCode: '30110001',
    category: 'rechargeMissing',
    subject: 'অনলাইন রিচার্জ গ্রাহকের নম্বরে যায়নি',
    msisdn: '01558417730',
    status: 'open',
    raisedHoursAgo: 1,
  },
  {
    id: 'CMP-2026-0398',
    posCode: '20060794',
    category: 'rechargeMissing',
    subject: 'রিচার্জ কেটেছে কিন্তু গ্রাহক পাননি',
    msisdn: '01712345678',
    status: 'inProgress',
    raisedHoursAgo: 2,
    reply: { hoursAgo: 1, by: HELPDESK, note: 'Telepay-তে খোঁজ নেওয়া হচ্ছে।' },
  },
  {
    id: 'CMP-2026-0397',
    posCode: '30010001',
    category: 'other',
    subject: 'রুটের দোকানে নতুন পোস্টার পৌঁছায়নি',
    status: 'open',
    raisedHoursAgo: 10,
  },
  {
    id: 'CMP-2026-0396',
    posCode: '30120001',
    category: 'deviceIssue',
    subject: 'বিভিএস ডিভাইসে আঙুলের ছাপ মিলছে না',
    status: 'inProgress',
    raisedHoursAgo: 20,
    reply: { hoursAgo: 16, by: FIELD_SUPPORT, note: 'কাল দোকানে গিয়ে ডিভাইস দেখা হবে।' },
  },
  {
    id: 'CMP-2026-0395',
    posCode: '30110001',
    category: 'activationFailed',
    subject: 'সিম পৌঁছেছে কিন্তু চালু হয়নি',
    msisdn: '01570221904',
    status: 'inProgress',
    raisedHoursAgo: 29,
    reply: { hoursAgo: 25, by: HELPDESK, note: 'সিবিএস টিমকে জানানো হয়েছে।' },
  },
  {
    id: 'CMP-2026-0394',
    posCode: '30020001',
    category: 'stockShortage',
    subject: 'চালানে ৫০টি অগ্নি সিম কম এসেছে',
    status: 'inProgress',
    raisedHoursAgo: 30,
    reply: { hoursAgo: 22, by: INVENTORY, note: 'চালান CHL-2026-0881 মিলিয়ে দেখা হচ্ছে।' },
  },
  {
    id: 'CMP-2026-0392',
    posCode: '30120001',
    category: 'stockShortage',
    subject: 'তারুণ্য সিমের একটি বাক্স পাওয়া যায়নি',
    status: 'open',
    raisedHoursAgo: 57,
  },
  {
    id: 'CMP-2026-0391',
    posCode: '20060794',
    category: 'commissionMissing',
    subject: 'টার্গেট বোনাস জমা হয়নি',
    status: 'open',
    raisedHoursAgo: 78,
  },
  {
    id: 'CMP-2026-0390',
    posCode: '30020001',
    category: 'commissionMissing',
    subject: 'প্রোডাক্ট বিক্রয়ের কমিশন কম এসেছে',
    status: 'open',
    raisedHoursAgo: 83,
  },
  {
    id: 'CMP-2026-0383',
    posCode: '30110001',
    category: 'other',
    subject: 'কুরিয়ার চার্জ দুইবার কাটা হয়েছে',
    status: 'resolved',
    raisedHoursAgo: 140,
    reply: { hoursAgo: 96, by: HELPDESK, note: 'বাড়তি চার্জ সমন্বয় করা হয়েছে।' },
  },
  {
    id: 'CMP-2026-0380',
    posCode: '30020001',
    category: 'rechargeMissing',
    subject: 'রিচার্জ ফেরত আসেনি',
    msisdn: '01521880046',
    status: 'resolved',
    raisedHoursAgo: 170,
    reply: { hoursAgo: 167, by: HELPDESK, note: 'টাকা ব্যালান্সে ফেরত দেওয়া হয়েছে।' },
  },
  {
    id: 'CMP-2026-0377',
    posCode: '20060794',
    category: 'deviceIssue',
    subject: 'বিভিএস ডিভাইস চালু হচ্ছে না',
    status: 'resolved',
    raisedHoursAgo: 216,
    reply: { hoursAgo: 190, by: FIELD_SUPPORT, note: 'ডিভাইস বদলে দেওয়া হয়েছে।' },
  },
  {
    id: 'CMP-2026-0374',
    posCode: '30010001',
    category: 'deviceIssue',
    subject: 'রুটের ফোনে অ্যাপ খুলছিল না',
    status: 'resolved',
    raisedHoursAgo: 250,
    reply: { hoursAgo: 230, by: FIELD_SUPPORT, note: 'নতুন সংস্করণ বসানো হয়েছে।' },
  },
  {
    id: 'CMP-2026-0371',
    posCode: '30120001',
    category: 'activationFailed',
    subject: 'অ্যাক্টিভেশন মাঝপথে আটকে ছিল',
    msisdn: '01540917802',
    status: 'resolved',
    raisedHoursAgo: 290,
    reply: { hoursAgo: 275, by: HELPDESK, note: 'সিম চালু হয়েছে।' },
  },
]

export const seesComplaint = (viewer: string, raiser: string): boolean =>
  viewer === raiser || isOverseer(viewer)
