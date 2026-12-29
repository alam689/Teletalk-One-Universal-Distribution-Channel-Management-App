import { formatIdentifier } from '../../i18n/format'
import type { OutboxEntry } from '../../lib/outbox'
import type { IconName } from '../../components/Icon'

/** Pill tones, mirrored from the component kit so this file stays UI-free. */
export type StatusTone = 'ok' | 'warn' | 'danger' | 'muted'
import type { LedgerEntry, LedgerKind, LedgerState } from './counterTypes'

/**
 * The ledger's one interesting problem: **the server's list is not the whole
 * truth.**
 *
 * A retailer who activated a SIM with the tower down goes to this screen to
 * ask "did that go through?". The server has never heard of it. So the client
 * merges its own unsent queue in, marked as local, and the answer is on the
 * screen instead of being a phone call to the zonal office.
 *
 * Only *unsettled* queue entries are merged. Once the server has confirmed
 * one it appears in the server's own list, and showing both would have the
 * retailer counting the same activation twice.
 */

const KIND_ICON: Record<LedgerKind, IconName> = {
  activation: 'sim',
  replacement: 'simSwap',
  portIn: 'portIn',
  ownership: 'person',
  planMigration: 'number',
  recharge: 'bolt',
  productSell: 'box',
}

const STATE_TONE: Record<LedgerState, StatusTone> = {
  settled: 'ok',
  pending: 'warn',
  failed: 'danger',
  reversed: 'muted',
}

export const iconForKind = (kind: LedgerKind): IconName => KIND_ICON[kind] ?? 'list'
export const toneForState = (state: LedgerState): StatusTone => STATE_TONE[state] ?? 'muted'

const KNOWN_KINDS = new Set<string>(Object.keys(KIND_ICON))

function readBody(body: unknown): { msisdn: string; amount?: number } {
  if (typeof body !== 'object' || body === null) return { msisdn: '' }
  const record = body as Record<string, unknown>
  return {
    msisdn: typeof record.msisdn === 'string' ? record.msisdn : '',
    amount: typeof record.amount === 'number' ? record.amount : undefined,
  }
}

/** Queue entries the server has not confirmed, as ledger rows. */
export function queuedAsLedger(entries: OutboxEntry[]): LedgerEntry[] {
  return entries
    .filter((e) => e.status !== 'settled')
    .filter((e) => KNOWN_KINDS.has(e.kind))
    .map((entry) => {
      const { msisdn, amount } = readBody(entry.body)
      return {
        // The idempotency key, not a CBS reference — there isn't one yet, and
        // inventing something that looks like one would be worse than blank.
        id: entry.id,
        kind: entry.kind as LedgerKind,
        msisdn,
        amount,
        at: new Date(entry.queuedAt).toISOString(),
        state: entry.status === 'failed' ? 'failed' : 'pending',
        local: true,
      }
    })
}

export type LedgerFilter = 'all' | 'activation' | 'recharge' | 'attention'

/** `attention` is the filter a retailer actually wants: what isn't finished. */
export function applyFilter(rows: LedgerEntry[], filter: LedgerFilter): LedgerEntry[] {
  switch (filter) {
    case 'activation':
      return rows.filter((r) => r.kind !== 'recharge' && r.kind !== 'productSell')
    case 'recharge':
      return rows.filter((r) => r.kind === 'recharge' || r.kind === 'productSell')
    case 'attention':
      return rows.filter((r) => r.state !== 'settled')
    default:
      return rows
  }
}

/* ---------------------------- search and dates --------------------------- */

/** Matched the way the query is read: without its hyphens. */
const reference = (id: string) => id.toLowerCase().replace(/-/g, '')

/**
 * Rows for a customer's number, or for the reference on a receipt.
 *
 * Part of a number is enough here, unlike the customer lookup: this searches
 * the outlet's own transactions, not the subscriber base. A number pasted as
 * +88015… matches the 015… the ledger holds.
 */
export function searchLedger(rows: LedgerEntry[], query: string): LedgerEntry[] {
  const wanted = formatIdentifier(query).toLowerCase()
  if (!wanted) return rows
  const number = wanted.replace(/^\+?880(?=1)/, '0')
  return rows.filter((r) => r.msisdn.includes(number) || reference(r.id).includes(wanted))
}

export type LedgerSpan = 'any' | 'today' | 'week' | 'month' | 'custom'

/** Days as `YYYY-MM-DD`, both included. An absent end is open. */
export interface DayRange {
  from?: string
  to?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The day on the retailer's own clock. `toISOString` would give London's. */
export const dayOf = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function spanRange(span: LedgerSpan, custom: DayRange, now = new Date()): DayRange {
  if (span === 'any') return {}
  if (span === 'custom') return custom
  const back = { today: 0, week: 6, month: 29 }[span]
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)
  return { from: dayOf(from), to: dayOf(now) }
}

/** An `error.*` key for a typed day, or null. Blank is an open end, not a mistake. */
export function dayError(day: string): string | null {
  if (!day) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return 'error.dateInvalid'
  const [, y, m, d] = match.map(Number)
  // The round trip rejects 2026-02-30, which Date would roll into March.
  return dayOf(new Date(y!, m! - 1, d)) === day ? null : 'error.dateInvalid'
}

export function inRange(rows: LedgerEntry[], { from, to }: DayRange): LedgerEntry[] {
  // ISO days compare correctly as text.
  return rows.filter((r) => {
    const day = dayOf(new Date(r.at))
    return (!from || day >= from) && (!to || day <= to)
  })
}

/** Newest first, with the queue's own rows above the server's at equal times. */
export function mergeLedger(server: LedgerEntry[], queued: LedgerEntry[]): LedgerEntry[] {
  return [...queued, ...server].sort((a, b) => {
    const diff = new Date(b.at).getTime() - new Date(a.at).getTime()
    if (diff !== 0) return diff
    return Number(b.local ?? false) - Number(a.local ?? false)
  })
}
