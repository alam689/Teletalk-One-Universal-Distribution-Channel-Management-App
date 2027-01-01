import { CENTRAL_STORE, ZONAL_STORE, type StockLine } from './stockMoves'

/**
 * Mock warehouse levels: what is promised, and when to reorder.
 *
 * The inventory page and the "running low" notice both read these, so a notice
 * never names a line the page does not flag. On-hand stock is handed in, since
 * it is counted where every other stock figure is.
 */

export type WarehouseScope = 'central' | 'zonal'

/** Whose stock screen counts the same shelves as each warehouse page. */
export const KEEPER: Record<WarehouseScope, string> = {
  central: CENTRAL_STORE,
  zonal: ZONAL_STORE,
}

interface Level {
  productCode: string
  /** Promised to approved orders that have not left yet. */
  allocated: number
  reorderLevel: number
}

const LEVELS: Record<WarehouseScope, [code: string, allocated: number, reorder: number][]> = {
  central: [
    ['AGNI', 120_000, 400_000],
    ['BORNOMALA', 54_000, 350_000],
    ['TARUNNO', 60_000, 450_000],
    ['APON', 20_000, 180_000],
    ['SCRATCH100', 90_000, 300_000],
  ],
  zonal: [
    ['AGNI', 11_000, 30_000],
    ['BORNOMALA', 9_000, 35_000],
    ['TARUNNO', 4_000, 20_000],
    ['APON', 1_700, 12_000],
    ['SCRATCH100', 6_000, 20_000],
  ],
}

/** Promised less released since the app was opened, by `scope:product`. */
const promised = new Map<string, number>()

/** A negative quantity releases what was promised. */
export function promiseStock(scope: WarehouseScope, lines: StockLine[]): void {
  for (const { productCode, quantity } of lines) {
    const key = `${scope}:${productCode}`
    promised.set(key, (promised.get(key) ?? 0) + quantity)
  }
}

export const levelsOf = (scope: WarehouseScope): Level[] =>
  LEVELS[scope].map(([productCode, allocated, reorderLevel]) => ({
    productCode,
    allocated: Math.max(0, allocated + (promised.get(`${scope}:${productCode}`) ?? 0)),
    reorderLevel,
  }))

/** The products whose free stock is under its reorder level. */
export const belowReorder = (scope: WarehouseScope, onHand: Map<string, number>): string[] =>
  levelsOf(scope)
    .filter((l) => (onHand.get(l.productCode) ?? 0) - l.allocated < l.reorderLevel)
    .map((l) => l.productCode)

/** Test hook — resets module state between cases. */
export function __resetPromises(): void {
  promised.clear()
}
