import { simSerialError } from '../activation/esafValidation'

/**
 * The SIM serial inside whatever a barcode said, or null.
 *
 * Packs print it alone, with a label in front, or inside a longer QR text, and
 * some pad a 19-digit serial with an `F`. The digits must stand on their own:
 * a 19-digit slice of a longer number is a different number.
 */
export function iccidFrom(scanned: string): string | null {
  const compact = scanned.replace(/(\d)[ -](?=\d)/g, '$1')
  const found = /(?<!\d)89\d{17,18}(?!\d)/.exec(compact)?.[0]
  return found && !simSerialError(found) ? found : null
}
