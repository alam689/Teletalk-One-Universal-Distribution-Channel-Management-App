import { commissionFiguresFor, outletsSeenBy } from '../counter/commissionFigures'
import { monthLabel } from '../counter/counterMock'
import { targetFiguresFor } from '../counter/outletFigures'
import { duesFor } from '../counter/outletRecords'
import type { Performance, PerformanceScore, SubsidySummary } from './opsTypes'

/**
 * Mock scorecard and subsidy, per account.
 *
 * Sales scores are the target screen's percentages, the deposit score is the
 * share of dues not yet late, and the activation subsidy is paid on the
 * activations the commission screen counts. Only KYC quality is stated here.
 */

const KYC_QUALITY: Record<string, number> = {
  '20060794': 94,
  '30020001': 91,
  '30110001': 97,
  '30120001': 89,
}

const percent = (part: number, whole: number) => Math.min(100, Math.round((part / whole) * 100))

const average = (ns: number[]) => Math.round(ns.reduce((a, b) => a + b, 0) / ns.length)

/** This week's daily pace against the month's. */
function paceOf(posCode: string | null, code: string): PerformanceScore['trend'] {
  const { week, month } = commissionFiguresFor(posCode).summary
  const daily = (s: typeof week, days: number) =>
    (s.lines.find((l) => l.code === code)?.count ?? 0) / days
  const pace = daily(week, 7) / daily(month, 30)
  return pace > 1.02 ? 'up' : pace < 0.98 ? 'down' : 'flat'
}

export function performanceFor(posCode: string | null): Performance {
  const { activation, recharge } = targetFiguresFor(posCode)
  const { total, overdue } = duesFor(posCode)
  const outlets = outletsSeenBy(posCode)
  const onTime = total === 0 ? 100 : percent(total - overdue, total)
  const scores: PerformanceScore[] = [
    {
      code: 'activation',
      label: { bn: 'অ্যাক্টিভেশন', en: 'Activation' },
      score: percent(activation.achieved, activation.target),
      max: 100,
      trend: paceOf(posCode, 'activation'),
    },
    {
      code: 'recharge',
      label: { bn: 'রিচার্জ', en: 'Recharge' },
      score: percent(recharge.achieved, recharge.target),
      max: 100,
      trend: paceOf(posCode, 'recharge'),
    },
    {
      code: 'quality',
      label: { bn: 'কেওয়াইসি মান', en: 'KYC quality' },
      score: average(outlets.map((pos) => KYC_QUALITY[pos])),
      max: 100,
      trend: 'flat',
    },
    {
      code: 'compliance',
      label: { bn: 'সময়মতো জমা', en: 'On-time deposit' },
      score: onTime,
      max: 100,
      trend: onTime < 75 ? 'down' : 'up',
    },
  ]
  const overall = average(scores.map((s) => s.score))
  return {
    period: monthLabel(0).label,
    overall,
    // A rank belongs to one outlet; those who oversee several have none.
    ...(outlets.length === 1 && { rank: Math.max(1, 93 - overall), ofOutlets: 212 }),
    scores,
  }
}

const RURAL_SHARE = 0.7
const RURAL_RATE = 30
const POSM_UPKEEP = 500
const CONNECTIVITY = 300

export function subsidyFor(posCode: string | null): SubsidySummary {
  const outlets = outletsSeenBy(posCode)
  const rural = outlets.reduce(
    (total, pos) => total + Math.round(targetFiguresFor(pos).activation.achieved * RURAL_SHARE),
    0,
  )
  const items: SubsidySummary['items'] = [
    {
      code: 'ruralActivation',
      label: { bn: 'গ্রামীণ অ্যাক্টিভেশন ভর্তুকি', en: 'Rural activation subsidy' },
      basis: 'perActivation',
      rate: RURAL_RATE,
      earned: rural * RURAL_RATE,
      status: 'pending',
    },
    {
      code: 'posmUpkeep',
      label: { bn: 'পিওএসএম রক্ষণাবেক্ষণ', en: 'POSM upkeep' },
      basis: 'monthly',
      rate: POSM_UPKEEP,
      earned: POSM_UPKEEP * outlets.length,
      status: 'paid',
    },
    {
      code: 'connectivity',
      label: { bn: 'ইন্টারনেট ভাতা', en: 'Connectivity allowance' },
      basis: 'monthly',
      rate: CONNECTIVITY,
      earned: CONNECTIVITY * outlets.length,
      status: 'paid',
    },
  ]
  const earned = (status: 'paid' | 'pending') =>
    items.filter((i) => i.status === status).reduce((total, i) => total + i.earned, 0)
  const paid = earned('paid')
  const pending = earned('pending')
  return { total: paid + pending, paid, pending, items }
}
