import type { Bilingual } from '../auth/authTypes'

/**
 * Mock stock orders waiting on a desk that is told about them.
 *
 * The orders themselves live with the lifting desks, which only the portal
 * has. They report each step here, so a notice goes once its desk has acted
 * and the next desk gets one of its own.
 */

const DESKS = ['depositRaised', 'depositVerified', 'invoiced'] as const
type Desk = (typeof DESKS)[number]

export interface WaitingOrder {
  id: string
  stage: string
  dealerName: Bilingual
  invoiceNumber?: string
  /** When it reached the desk; absent for the orders the demo opens with. */
  at?: string
}

/** The orders the demo opens with, as `liftingMock.ts` seeds them. */
const opening = (): WaitingOrder[] => {
  const dealerName = { bn: 'মেসার্স হক এন্টারপ্রাইজ', en: 'M/S Haque Enterprise' }
  return [
    { id: 'LR-2026-0103', stage: 'depositRaised', dealerName },
    { id: 'LR-2026-0104', stage: 'depositVerified', dealerName },
    { id: 'LR-2026-0105', stage: 'invoiced', dealerName, invoiceNumber: 'ERP-INV-2026-3341' },
  ]
}

let waiting = opening()

export const ordersAt = (desk: Desk): WaitingOrder[] => waiting.filter((o) => o.stage === desk)

/** The order has moved: it leaves one desk, and may reach another. */
export function orderMoved(order: WaitingOrder): void {
  const others = waiting.filter((o) => o.id !== order.id)
  waiting = DESKS.some((desk) => desk === order.stage) ? [order, ...others] : others
}

/** Test hook — resets module state between cases. */
export function __resetOrderNotices(): void {
  waiting = opening()
}
