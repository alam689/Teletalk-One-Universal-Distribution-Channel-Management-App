import { Platform } from 'react-native'
import { Contact, requestPermissionsAsync } from 'expo-contacts'
import { formatIdentifier } from '../i18n/format'

/** The system picker exists on a handset only. */
export const canPickContact = Platform.OS !== 'web'

/** +880 15…, 88015…, 015-… → 015…, or null when it is not a mobile number. */
export function localMsisdn(raw: string): string | null {
  const digits = formatIdentifier(raw).replace(/\D/g, '')
  return /^(?:88)?(01\d{9})$/.exec(digits)?.[1] ?? null
}

/** Of a contact's numbers, the Teletalk one if there is one. */
export function bestNumber(numbers: (string | undefined)[]): string | null {
  const mobiles = numbers.flatMap((raw) => (raw && localMsisdn(raw)) || [])
  return mobiles.find((n) => n.startsWith('015')) ?? mobiles[0] ?? null
}

export type Picked =
  | { kind: 'number'; msisdn: string }
  | { kind: 'none' }
  | { kind: 'cancelled' }

/**
 * One contact, chosen in the phone's own screen. The list is never read: the
 * permission is what the system asks for before it will give up the number of
 * the contact that was picked.
 */
export async function pickContact(): Promise<Picked> {
  const { granted } = await requestPermissionsAsync()
  if (!granted) throw new Error('contacts permission refused')
  const contact = await Contact.presentPicker()
  if (!contact) return { kind: 'cancelled' }
  const msisdn = bestNumber((await contact.getPhones()).map((phone) => phone.number))
  return msisdn ? { kind: 'number', msisdn } : { kind: 'none' }
}
