import type { CustomerRecord } from './counterTypes'

/**
 * Mock subscribers, as the lookup and the full profile both read them.
 *
 * A SIM activated at the counter adds its customer here, so the number just
 * sold can be looked up straight away.
 */

const daysAgo = (n: number, hour: number, minute: number): string => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const CUSTOMERS: CustomerRecord[] = [
  {
    msisdn: '01512345678',
    name: { bn: 'মোছাঃ রেহানা পারভীন', en: 'Most. Rehana Parvin' },
    nid: '1234567890',
    status: 'active',
    productName: { bn: 'অগ্নি', en: 'Agni' },
    activatedOn: daysAgo(0, 12, 40),
  },
  {
    msisdn: '01566778899',
    name: { bn: 'মোঃ সাইফুল ইসলাম', en: 'Md. Saiful Islam' },
    nid: '9876543210123',
    status: 'active',
    productName: { bn: 'আপন', en: 'Apon' },
    activatedOn: daysAgo(2, 11, 12),
  },
  {
    msisdn: '01555010101',
    name: { bn: 'শামীমা আক্তার', en: 'Shamima Akter' },
    nid: '19911234567890123',
    status: 'barred',
    productName: { bn: 'বর্ণমালা', en: 'Bornomala' },
    activatedOn: daysAgo(430, 10, 0),
  },
]

let added: CustomerRecord[] = []

const all = (): CustomerRecord[] => [
  ...added,
  ...CUSTOMERS.filter((c) => !added.some((a) => a.msisdn === c.msisdn)),
]

/** Adds a customer, or replaces what is known of the number. */
export function recordCustomer(customer: CustomerRecord): void {
  added = [customer, ...added.filter((c) => c.msisdn !== customer.msisdn)]
}

export const findCustomer = (msisdn: string): CustomerRecord | undefined =>
  all().find((c) => c.msisdn === msisdn)

/** Exact match on the number or the NID. */
export const customersMatching = (query: string): CustomerRecord[] =>
  all().filter((c) => c.msisdn === query || c.nid === query)

/** SIMs activated on an NID since the app was opened. */
export const newSimsOn = (nid: string): number =>
  added.filter((a) => a.nid === nid && !CUSTOMERS.some((c) => c.msisdn === a.msisdn)).length

/** Test hook — resets module state between cases. */
export function __resetCustomers(): void {
  added = []
}
