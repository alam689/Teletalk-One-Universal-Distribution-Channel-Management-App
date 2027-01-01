import { findAccount } from '../auth/demoAccounts'
import type { Session } from '../auth/authTypes'
import { commissionFiguresFor } from '../counter/commissionFigures'
import { stockCountsFor } from '../counter/counterMock'
import { balanceOf } from './moneyFigures'

/** The home-screen figures a sale moves, for those the account shows at all. */
export function liveFiguresFor(posCode: string): Partial<Session['stats']> {
  const shown = findAccount(posCode)?.session.stats
  const sims = () => [...stockCountsFor(posCode, 'sim').values()].reduce((a, b) => a + b, 0)
  return {
    ...(shown?.balance !== undefined && { balance: balanceOf(posCode) }),
    ...(shown?.commissionToday !== undefined && {
      commissionToday: commissionFiguresFor(posCode).summary.today.total,
    }),
    ...(shown?.simStock !== undefined && { simStock: sims() }),
  }
}
