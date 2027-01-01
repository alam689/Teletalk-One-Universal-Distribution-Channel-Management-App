import { findAccount } from '../auth/demoAccounts'
import { statementLinesFor } from '../counter/counterMock'
import { commissionFiguresFor, commissionSince } from '../counter/commissionFigures'
import { salesFiguresFor } from '../counter/outletFigures'
import {
  collectedBy,
  duesFor,
  ledgerFor,
  nameOf,
  OUTLET_POS,
  paidFromWallet,
  soldSince,
  tillOf,
} from '../counter/outletRecords'
import type { Settlement, Wallet, WalletEntry } from './opsTypes'

/**
 * Mock wallet and settlements, per outlet.
 *
 * Both restate figures other screens already show, so they are read from there:
 * the balance from the home screen, sales from the ledger, commission from the
 * statement. Only top-ups and adjustments appear nowhere else.
 */

const daysAgo = (n: number, hour: number): string => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(hour, 30, 0, 0)
  return d.toISOString()
}

const RETAILER = '20060794'

const OTHER_MOVES: Record<string, { topUp: number; adjustment: number; serial: number }> = {
  [RETAILER]: { topUp: 5000, adjustment: -120, serial: 4411 },
  '30020001': { topUp: 200_000, adjustment: -1850, serial: 4398 },
  '30110001': { topUp: 20_000, adjustment: -240, serial: 4405 },
  '30120001': { topUp: 5000, adjustment: -310, serial: 4409 },
}

/** An admin has no wallet of its own, so it is shown the retailer's. */
export function walletFor(posCode: string | null): Wallet {
  const pos = tillOf(posCode)
  const { topUp, adjustment, serial } = OTHER_MOVES[pos]
  const { summary, statement } = commissionFiguresFor(pos)

  // A product sold over the counter is paid for from the wallet as well.
  const fromWallet = new Set(
    soldSince(pos)
      .filter(paidFromWallet)
      .map((row) => row.id),
  )
  const moves: Omit<WalletEntry, 'balanceAfter'>[] = [
    ...ledgerFor(pos)
      .filter(
        (row) => row.state === 'settled' && (row.kind === 'recharge' || fromWallet.has(row.id)),
      )
      .map((row) => ({
        id: `W-${row.id}`,
        at: row.at,
        kind: 'sale' as const,
        amount: -(row.amount ?? 0),
        reference: row.id,
      })),
    ...collectedBy(pos).map((collection) => ({
      id: `W-${collection.id}`,
      at: collection.at,
      kind: 'collection' as const,
      amount: collection.amount,
      reference: collection.id,
    })),
    {
      id: `W-${serial}-T`,
      at: daysAgo(1, 9),
      kind: 'topUp',
      amount: topUp,
      reference: `TOP-2026-${serial}`,
    },
    {
      id: `W-${serial}-C`,
      at: daysAgo(2, 16),
      kind: 'commission',
      amount: summary.week.paid,
      reference: statement[0].ref,
    },
    {
      id: `W-${serial}-A`,
      at: daysAgo(4, 11),
      kind: 'adjustment',
      amount: adjustment,
      reference: `ADJ-2026-${serial}`,
    },
  ]
  moves.sort((a, b) => b.at.localeCompare(a.at))

  // Newest first, so walk back from today's balance.
  const balance = balanceOf(pos)
  let running = balance
  const entries = moves.map((move) => {
    const balanceAfter = running
    running = Math.round((running - move.amount) * 100) / 100
    return { ...move, balanceAfter }
  })
  return { balance, creditLimit: duesFor(pos).creditLimit, entries }
}

/** The home screen's opening TeleCharge balance, less sales, plus collections. */
export function balanceOf(posCode: string | null): number {
  const opening = findAccount(tillOf(posCode))?.session.stats.balance ?? 0
  const spent = soldSince(posCode)
    .filter(paidFromWallet)
    .reduce((total, sale) => total + (sale.amount ?? 0), 0)
  const taken = collectedBy(tillOf(posCode)).reduce((total, c) => total + c.amount, 0)
  return Math.round((opening - spent + taken) * 100) / 100
}

/** What a month sold, at a typical price for each SIM and product. */
function grossFor(posCode: string): number {
  const { rechargeAmount, activations } = salesFiguresFor(posCode, 'month')
  const products =
    commissionFiguresFor(posCode).summary.month.lines.find((l) => l.code === 'productSell')
      ?.count ?? 0
  return rechargeAmount + activations * 200 + products * 500
}

/** The same, for what was sold since the app was opened. */
const grossSince = (posCode: string): number =>
  soldSince(posCode).reduce((total, sale) => {
    const worth = { activation: 200, productSell: 500, recharge: sale.amount ?? 0 }
    return total + (worth[sale.kind as keyof typeof worth] ?? 0)
  }, 0)

function settlementsOf(posCode: string): Settlement[] {
  const { statement } = commissionFiguresFor(posCode)
  const gross = grossFor(posCode)
  // Today's sales belong to this month and must not move a closed one.
  const before = gross - grossSince(posCode)
  const earnedBefore = statement[0].earned - commissionSince(posCode)
  const perTaka = (i: number) => (i === 0 ? gross / statement[0].earned : before / earnedBefore)
  return statementLinesFor(posCode).map((line, i) => ({
    id: statement[i].ref,
    period: line.label,
    // Earlier months sold in proportion to what they earned.
    grossSales: Math.round((perTaka(i) * line.earned) / 100) * 100,
    commission: line.earned,
    // The statement credits every month in full, so nothing was withheld.
    deductions: 0,
    net: line.earned,
    status: line.status === 'paid' ? 'settled' : 'pending',
    settledOn: line.paidOn,
    reference: line.paidOn && `BFT-2026-7${statement[i].ref.slice(-4)}`,
  }))
}

/** An outlet's own, or for those who oversee outlets, all of them by month. */
export function settlementsFor(posCode: string | null): Settlement[] {
  const pos = posCode ?? RETAILER
  if (OUTLET_POS.includes(pos)) return settlementsOf(pos)
  const each = OUTLET_POS.map((outlet) =>
    settlementsOf(outlet).map((row) => ({
      ...row,
      period: {
        bn: `${row.period.bn} · ${nameOf(outlet).bn}`,
        en: `${row.period.en} · ${nameOf(outlet).en}`,
      },
    })),
  )
  return each[0].flatMap((_, month) => each.map((rows) => rows[month]))
}
