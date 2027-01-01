import { findAccount } from '../features/auth/demoAccounts'
import type { Capability } from '../features/auth/authTypes'
import { CAPABILITIES_BY_ROLE } from '../features/auth/roles'
import { DESK_SPECS } from '../features/lifting/deskSpec'
import { requestsFor } from '../features/lifting/liftingMock'
import { queueFor } from '../features/lifting/liftingStates'
import { requisitionsFor } from '../features/ops/opsMock'

/** What is waiting at the desks an account works, counted as those desks do. */
export function pendingFor(posCode: string): number {
  const role = findAccount(posCode)?.role
  if (!role) return 0
  const can = (c: Capability) => CAPABILITIES_BY_ROLE[role].includes(c)
  const requisitions = can('requisition.approve')
    ? requisitionsFor(posCode).filter(
        (r) => r.stage === 'raised' && r.outletPosCode !== posCode,
      ).length
    : 0
  return DESK_SPECS.filter((d) => !d.ownLedger && can(d.capability)).reduce(
    (total, d) => total + queueFor(requestsFor(posCode), d.stage, can, posCode).length,
    requisitions,
  )
}
