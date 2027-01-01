/**
 * Mock stock movements since the app was opened.
 *
 * Every action that moves goods writes here — a sale, a return, a transfer, a
 * count, a requisition handed over, a consignment dispatched or received — and
 * every screen that states stock adds these to its opening figure. One list,
 * so what leaves one shelf and reaches another cannot disagree.
 */

export interface StockMove {
  at: string
  /** The sale, challan or requisition it happened under. */
  reference: string
  productCode: string
  /** Signed: negative is stock leaving the shelf. */
  quantity: number
}

export interface StockLine {
  productCode: string
  quantity: number
}

const RETAILER = '20060794'
export const ZONAL_STORE = '30040001'
export const CENTRAL_STORE = '30090001'

/**
 * Staff who work from someone else's shelf: the inventory officer from the
 * zone's, the admin from the centre's. The field and invoice officers hold none
 * and their stock screen shows the retailer's.
 */
const SHARED: Record<string, string> = {
  '30060001': ZONAL_STORE,
  '30100001': CENTRAL_STORE,
  '30030001': RETAILER,
  '30050001': RETAILER,
}

export const shelfOf = (posCode: string | null): string => {
  const pos = posCode ?? RETAILER
  return SHARED[pos] ?? pos
}

const moves = new Map<string, StockMove[]>()

/** Newest first. */
export const movesOf = (posCode: string | null): StockMove[] =>
  moves.get(shelfOf(posCode)) ?? []

export const movedSince = (posCode: string | null, productCode: string): number =>
  movesOf(posCode)
    .filter((move) => move.productCode === productCode)
    .reduce((total, move) => total + move.quantity, 0)

/** Writes it down. To take stock that must be there, use `takeStock`. */
export function moveStock(posCode: string | null, lines: StockLine[], reference: string): void {
  const at = new Date().toISOString()
  const added = lines
    .filter((line) => line.quantity !== 0)
    .map((line) => ({ ...line, at, reference }))
  moves.set(shelfOf(posCode), [...added, ...movesOf(posCode)])
}

/** Test hook — resets module state between cases. */
export function __resetStockMoves(): void {
  moves.clear()
}
